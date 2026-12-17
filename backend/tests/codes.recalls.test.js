import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';

let mongod;
let app;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  app = createApp();
}, 300000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe('TraceFlow QR Codes, Lookup & Recall Management Suite', () => {
  let orgAToken;
  let orgBToken;
  let whId;
  let prodId;
  let batchId;
  let recallId;
  let draftRecallId;

  it('sets up Org A, Org B, warehouse, product with barcode, and batch', async () => {
    const regA = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'CodeOrg A',
      name: 'Owner A',
      email: 'codea@test.com',
      password: 'Password123!',
    });
    orgAToken = regA.body.data.accessToken;

    const regB = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'CodeOrg B',
      name: 'Owner B',
      email: 'codeb@test.com',
      password: 'Password123!',
    });
    orgBToken = regB.body.data.accessToken;

    const [wh, prod] = await Promise.all([
      request(app).post('/api/v1/warehouses').set('Authorization', `Bearer ${orgAToken}`).send({ name: 'Code WH', code: 'CD-W1' }),
      request(app).post('/api/v1/products').set('Authorization', `Bearer ${orgAToken}`).send({
        name: 'Scanned Med',
        sku: 'SCN-100',
        barcode: '4901234567894',
      }),
    ]);
    whId = wh.body.data._id;
    prodId = prod.body.data._id;

    const batchRes = await request(app)
      .post('/api/v1/batches')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        batchNumber: 'LOT-SCAN-1',
        productId: prodId,
        warehouseId: whId,
        quantity: 60,
      });
    batchId = batchRes.body.data._id;
  });

  it('1-4. Generates non-sensitive QR codes and enforces tenant-scoped barcode/QR lookup', async () => {
    const [pQr, bQr, wQr] = await Promise.all([
      request(app).post(`/api/v1/codes/products/${prodId}`).set('Authorization', `Bearer ${orgAToken}`),
      request(app).post(`/api/v1/codes/batches/${batchId}`).set('Authorization', `Bearer ${orgAToken}`),
      request(app).post(`/api/v1/codes/warehouses/${whId}`).set('Authorization', `Bearer ${orgAToken}`),
    ]);
    expect(pQr.status).toBe(200);
    expect(pQr.body.data.qrPayload).toBe(`traceflow://PRODUCT/${prodId}`);
    expect(pQr.body.data.qrDataUrl).toMatch(/^data:image\/png;base64,/);
    expect(bQr.body.data.qrPayload).toBe(`traceflow://BATCH/${batchId}`);
    expect(wQr.body.data.qrPayload).toBe(`traceflow://WAREHOUSE/${whId}`);

    // Lookup by barcode
    const barLookup = await request(app)
      .get('/api/v1/codes/lookup/4901234567894')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(barLookup.status).toBe(200);
    expect(barLookup.body.data.entityType).toBe('PRODUCT');
    expect(barLookup.body.data.product.sku).toBe('SCN-100');

    // Lookup by QR payload URI
    const uriLookup = await request(app)
      .get(`/api/v1/codes/lookup/${encodeURIComponent(bQr.body.data.qrPayload)}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(uriLookup.status).toBe(200);
    expect(uriLookup.body.data.entityType).toBe('BATCH');

    // Cross-tenant lookup blocked
    const crossLookup = await request(app)
      .get('/api/v1/codes/lookup/4901234567894')
      .set('Authorization', `Bearer ${orgBToken}`);
    expect(crossLookup.status).toBe(404);

    // Invalid code returns 404
    const badLookup = await request(app)
      .get('/api/v1/codes/lookup/NON-EXISTENT-CODE')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(badLookup.status).toBe(404);
  });

  it('5-12. Draft recall, activation, quarantine, dispatch blocking, resolution, cancellation, audit & cross-tenant denial', async () => {
    // 5. Create DRAFT recall -> does not quarantine yet
    const draft = await request(app)
      .post('/api/v1/recalls')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        batchId,
        title: 'Seal Inspection',
        reason: 'Pending QA seal inspection',
        severity: 'HIGH',
        status: 'DRAFT',
      });
    expect(draft.status).toBe(201);
    expect(draft.body.data.status).toBe('DRAFT');
    recallId = draft.body.data._id;

    // 6-7. Activate recall -> quarantines 60 units
    const act = await request(app)
      .post(`/api/v1/recalls/${recallId}/activate`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(act.status).toBe(200);
    expect(act.body.data.status).toBe('ACTIVE');
    expect(act.body.data.quarantinedQty).toBe(60);

    // Verify inventory quarantinedQty = 60, availableQty = 0
    const inv = await request(app)
      .get(`/api/v1/inventory?productId=${prodId}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(inv.body.data[0].availableQty).toBe(0);
    expect(inv.body.data[0].quarantinedQty).toBe(60);

    // 8. Dispatch from recalled batch blocked
    const blocked = await request(app)
      .post('/api/v1/inventory/dispatch')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ productId: prodId, warehouseId: whId, batchId, quantity: 5 });
    expect(blocked.status).toBe(409);
    expect(blocked.body.code).toBe('BATCH_NOT_ACTIVE');

    // Investigation detail endpoint
    const detail = await request(app)
      .get(`/api/v1/recalls/${recallId}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.movements.some((m) => m.type === 'RECALL_QUARANTINE')).toBe(true);

    // 10. Resolve recall
    const resolved = await request(app)
      .post(`/api/v1/recalls/${recallId}/resolve`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ resolutionNotes: 'Stock destroyed safely' });
    expect(resolved.status).toBe(200);
    expect(resolved.body.data.status).toBe('RESOLVED');

    // 9. Create & cancel another draft recall
    const d2 = await request(app)
      .post('/api/v1/recalls')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ batchId, reason: 'False alarm', status: 'DRAFT' });
    draftRecallId = d2.body.data._id;
    const cancel = await request(app)
      .post(`/api/v1/recalls/${draftRecallId}/cancel`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(cancel.status).toBe(200);
    expect(cancel.body.data.status).toBe('CANCELLED');

    // 12. Cross-tenant recall access blocked
    const crossRecall = await request(app)
      .get(`/api/v1/recalls/${recallId}`)
      .set('Authorization', `Bearer ${orgBToken}`);
    expect(crossRecall.status).toBe(404);

    // 11. Audit logs recorded
    const logs = await request(app)
      .get('/api/v1/audit-logs?entityType=Recall')
      .set('Authorization', `Bearer ${orgAToken}`);
    const actions = logs.body.data.map((l) => l.action);
    expect(actions).toContain('RECALL_CREATED');
    expect(actions).toContain('RECALL_ACTIVATED');
    expect(actions).toContain('RECALL_RESOLVED');
    expect(actions).toContain('RECALL_CANCELLED');
  });
});
