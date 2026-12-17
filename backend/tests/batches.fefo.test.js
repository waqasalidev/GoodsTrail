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

describe('TraceFlow Batch Tracking, FEFO & Expiry Control Suite', () => {
  let orgAToken;
  let orgBToken;
  let wh1Id;
  let wh2Id;
  let prodId;
  let custId;
  let batchSoonId;
  let batchLaterId;
  let batchExpiredId;
  let batchQuarantinedId;

  const daysFromNow = (d) => new Date(Date.now() + d * 24 * 60 * 60 * 1000).toISOString();

  it('1-2. Creates batches, rejects invalid date ranges and duplicate batch numbers', async () => {
    const regA = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'BatchOrg A',
      name: 'Owner A',
      email: 'bcha@test.com',
      password: 'Password123!',
    });
    orgAToken = regA.body.data.accessToken;

    const regB = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'BatchOrg B',
      name: 'Owner B',
      email: 'bchb@test.com',
      password: 'Password123!',
    });
    orgBToken = regB.body.data.accessToken;

    const [wh1, wh2, prod, cust] = await Promise.all([
      request(app).post('/api/v1/warehouses').set('Authorization', `Bearer ${orgAToken}`).send({ name: 'Bch WH1', code: 'BW1' }),
      request(app).post('/api/v1/warehouses').set('Authorization', `Bearer ${orgAToken}`).send({ name: 'Bch WH2', code: 'BW2' }),
      request(app).post('/api/v1/products').set('Authorization', `Bearer ${orgAToken}`).send({ name: 'Vaccine Vial', sku: 'VAC-1', unitCost: 15 }),
      request(app).post('/api/v1/customers').set('Authorization', `Bearer ${orgAToken}`).send({ name: 'Clinic A' }),
    ]);
    wh1Id = wh1.body.data._id;
    wh2Id = wh2.body.data._id;
    prodId = prod.body.data._id;
    custId = cust.body.data._id;

    // Invalid date range (expiry before mfg)
    const badDate = await request(app)
      .post('/api/v1/batches')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        batchNumber: 'BAD-DATE',
        productId: prodId,
        warehouseId: wh1Id,
        quantity: 10,
        manufacturingDate: daysFromNow(10),
        expiryDate: daysFromNow(5),
      });
    expect(badDate.status).toBe(400);

    // Expired batch (past expiry)
    const bExp = await request(app)
      .post('/api/v1/batches')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        batchNumber: 'LOT-EXPIRED',
        productId: prodId,
        warehouseId: wh1Id,
        quantity: 20,
        expiryDate: daysFromNow(-5),
      });
    expect(bExp.status).toBe(201);
    batchExpiredId = bExp.body.data._id;

    // Quarantined batch (expires in 2 days, but quarantined)
    const bQuar = await request(app)
      .post('/api/v1/batches')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        batchNumber: 'LOT-QUAR',
        productId: prodId,
        warehouseId: wh1Id,
        quantity: 20,
        expiryDate: daysFromNow(2),
      });
    batchQuarantinedId = bQuar.body.data._id;
    await request(app)
      .patch(`/api/v1/batches/${batchQuarantinedId}/status`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ status: 'QUARANTINED', reason: 'Damaged seal' });

    // Batch expiring in 5 days (30 units)
    const bSoon = await request(app)
      .post('/api/v1/batches')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        batchNumber: 'LOT-SOON',
        productId: prodId,
        warehouseId: wh1Id,
        quantity: 30,
        expiryDate: daysFromNow(5),
      });
    expect(bSoon.status).toBe(201);
    batchSoonId = bSoon.body.data._id;

    // Duplicate batch number rejected
    const dup = await request(app)
      .post('/api/v1/batches')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        batchNumber: 'LOT-SOON',
        productId: prodId,
        warehouseId: wh1Id,
        quantity: 10,
      });
    expect(dup.status).toBe(409);

    // Batch expiring in 45 days (40 units)
    const bLater = await request(app)
      .post('/api/v1/batches')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        batchNumber: 'LOT-LATER',
        productId: prodId,
        warehouseId: wh1Id,
        quantity: 40,
        expiryDate: daysFromNow(45),
      });
    expect(bLater.status).toBe(201);
    batchLaterId = bLater.body.data._id;
  });

  it('4-8. FEFO allocates earliest non-expired/non-quarantined batches across multiple batches', async () => {
    // Request 50 units via FEFO SalesOrder: must skip LOT-EXPIRED and LOT-QUAR,
    // deplete all 30 of LOT-SOON, and take 20 from LOT-LATER!
    const so = await request(app)
      .post('/api/v1/sales-orders')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        customerId: custId,
        warehouseId: wh1Id,
        allocationStrategy: 'FEFO',
        items: [{ productId: prodId, quantity: 50, unitPrice: 30 }],
      });
    expect(so.status).toBe(201);

    const conf = await request(app)
      .post(`/api/v1/sales-orders/${so.body.data._id}/confirm`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(conf.status).toBe(200);

    const ful = await request(app)
      .post(`/api/v1/sales-orders/${so.body.data._id}/fulfill`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(ful.status).toBe(200);
    expect(ful.body.data.dispatchedBatches.length).toBe(2);
    expect(ful.body.data.dispatchedBatches[0].batchNumber).toBe('LOT-SOON');
    expect(ful.body.data.dispatchedBatches[0].quantity).toBe(30);
    expect(ful.body.data.dispatchedBatches[1].batchNumber).toBe('LOT-LATER');
    expect(ful.body.data.dispatchedBatches[1].quantity).toBe(20);

    // LOT-SOON should now be DEPLETED
    const soonCheck = await request(app)
      .get(`/api/v1/batches/${batchSoonId}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(soonCheck.body.data.availableQuantity).toBe(0);
    expect(soonCheck.body.data.effectiveStatus).toBe('DEPLETED');

    // Direct dispatch from expired batch must fail
    const expDispatch = await request(app)
      .post('/api/v1/inventory/dispatch')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ productId: prodId, warehouseId: wh1Id, batchId: batchExpiredId, quantity: 5 });
    expect(expDispatch.status).toBe(409);
  });

  it('9-13. Preserves batch identity on transfer, checks expiry filters, timeline, and cross-tenant isolation', async () => {
    // Transfer 10 units of LOT-LATER from WH1 to WH2
    const trf = await request(app)
      .post('/api/v1/transfers')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        sourceWarehouseId: wh1Id,
        destinationWarehouseId: wh2Id,
        productId: prodId,
        batchId: batchLaterId,
        quantity: 10,
      });
    expect(trf.status).toBe(201);
    await request(app).post(`/api/v1/transfers/${trf.body.data._id}/approve`).set('Authorization', `Bearer ${orgAToken}`);
    await request(app).post(`/api/v1/transfers/${trf.body.data._id}/dispatch`).set('Authorization', `Bearer ${orgAToken}`);
    await request(app).post(`/api/v1/transfers/${trf.body.data._id}/receive`).set('Authorization', `Bearer ${orgAToken}`);

    // Verify LOT-LATER exists in WH2
    const wh2Batches = await request(app)
      .get(`/api/v1/batches?warehouseId=${wh2Id}&search=LOT-LATER`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(wh2Batches.body.data.length).toBe(1);
    expect(wh2Batches.body.data[0].availableQuantity).toBe(10);

    // Expiring & Expired endpoints
    const exp30 = await request(app)
      .get('/api/v1/batches/expiring?days=60')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(exp30.status).toBe(200);
    expect(exp30.body.data.some((b) => b.batchNumber === 'LOT-LATER')).toBe(true);

    const expired = await request(app)
      .get('/api/v1/batches/expired')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(expired.status).toBe(200);
    expect(expired.body.data.some((b) => b.batchNumber === 'LOT-EXPIRED')).toBe(true);

    // Timeline endpoint
    const timeline = await request(app)
      .get(`/api/v1/batches/${batchSoonId}/timeline`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(timeline.status).toBe(200);
    expect(timeline.body.data.customerDispatches.length).toBe(1);
    expect(timeline.body.data.timeline.length).toBeGreaterThanOrEqual(3);

    // Cross-tenant access blocked
    const cross = await request(app)
      .get(`/api/v1/batches/${batchSoonId}`)
      .set('Authorization', `Bearer ${orgBToken}`);
    expect(cross.status).toBe(404);
  });
});
