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

describe('TraceFlow End-to-End Multi-Tenant Workflows', () => {
  let orgAToken;
  let orgARefresh;
  let orgAId;
  let viewerToken;
  let orgBToken;

  let warehouse1Id;
  let warehouse2Id;
  let productId;
  let supplierId;
  let customerId;
  let batchId;
  let poId;
  let soId;

  it('1-2. Registers an organization, owner, and logs in with token rotation', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'Acme BioPharma',
      industry: 'Pharmaceuticals',
      name: 'Alice Owner',
      email: 'alice@acmebio.test',
      password: 'Password123!',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.refreshToken).toBeUndefined();
    expect(res.body.data.user.role).toBe('OWNER');
    orgAToken = res.body.data.accessToken;
    orgARefresh = res.headers['set-cookie'].find((c) => c.startsWith('refreshToken='));
    orgAId = res.body.data.organization._id;

    // Login
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'alice@acmebio.test',
      password: 'Password123!',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.accessToken).toBeTruthy();
    expect(loginRes.body.data.refreshToken).toBeUndefined();

    // Refresh token rotation via HttpOnly cookie
    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', orgARefresh);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.refreshToken).toBeUndefined();
    const rotatedCookie = refreshRes.headers['set-cookie'].find((c) => c.startsWith('refreshToken='));
    expect(rotatedCookie).toBeTruthy();
    expect(rotatedCookie).not.toBe(orgARefresh);

    // Reuse detection on old refresh cookie
    const reuseRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', orgARefresh);
    expect(reuseRes.status).toBe(401);
    expect(reuseRes.body.code).toBe('TOKEN_REUSE_DETECTED');
  });

  it('3-4. Creates an employee and assigns VIEWER role, verifying RBAC enforcement', async () => {
    const empRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        name: 'Bob Viewer',
        email: 'bob@acmebio.test',
        password: 'Password123!',
        role: 'VIEWER',
      });

    expect(empRes.status).toBe(201);
    expect(empRes.body.data.role).toBe('VIEWER');

    const bobLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'bob@acmebio.test',
      password: 'Password123!',
    });
    viewerToken = bobLogin.body.data.accessToken;

    // VIEWER cannot create a product
    const forbiddenRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ name: 'Unauthorized Item' });
    expect(forbiddenRes.status).toBe(403);
  });

  it('5-6. Creates warehouses, supplier, customer, and product with unique SKU', async () => {
    const wh1 = await request(app)
      .post('/api/v1/warehouses')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ name: 'Central Hub', code: 'WH-CEN', type: 'MAIN' });
    expect(wh1.status).toBe(201);
    warehouse1Id = wh1.body.data._id;

    const wh2 = await request(app)
      .post('/api/v1/warehouses')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ name: 'East Cold Storage', code: 'WH-EAST', type: 'COLD_STORAGE' });
    expect(wh2.status).toBe(201);
    warehouse2Id = wh2.body.data._id;

    const sup = await request(app)
      .post('/api/v1/suppliers')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ name: 'Global MedSupply', email: 'orders@medsupply.test' });
    expect(sup.status).toBe(201);
    supplierId = sup.body.data._id;

    const cust = await request(app)
      .post('/api/v1/customers')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ name: 'City Hospital', company: 'City Health', email: 'rx@cityhealth.test' });
    expect(cust.status).toBe(201);
    customerId = cust.body.data._id;

    const prod = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        name: 'Amoxicillin 500mg',
        sku: 'AMOX-500',
        category: 'Antibiotics',
        unitCost: 12,
        sellingPrice: 25,
        minStockLevel: 20,
      });
    expect(prod.status).toBe(201);
    productId = prod.body.data._id;

    // Duplicate SKU rejected
    const dupProd = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ name: 'Duplicate', sku: 'AMOX-500' });
    expect(dupProd.status).toBe(409);
  });

  it('7-9. Purchase Order workflow receives stock, creates batch, and is idempotent', async () => {
    const poRes = await request(app)
      .post('/api/v1/purchase-orders')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        supplierId,
        warehouseId: warehouse1Id,
        items: [
          {
            productId,
            quantity: 100,
            unitPrice: 12,
            batchNumber: 'BATCH-2026-A1',
            expiryDate: '2028-12-31',
          },
        ],
      });
    expect(poRes.status).toBe(201);
    poId = poRes.body.data._id;

    const approveRes = await request(app)
      .post(`/api/v1/purchase-orders/${poId}/approve`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(approveRes.status).toBe(200);

    const receiveRes = await request(app)
      .post(`/api/v1/purchase-orders/${poId}/receive`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(receiveRes.status).toBe(200);
    batchId = receiveRes.body.data.batches[0]._id;

    // Retry receive -> idempotent, must NOT double stock
    const retryReceive = await request(app)
      .post(`/api/v1/purchase-orders/${poId}/receive`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(retryReceive.status).toBe(200);

    const invRes = await request(app)
      .get(`/api/v1/inventory?productId=${productId}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(invRes.status).toBe(200);
    expect(invRes.body.data[0].onHandQty).toBe(100);
    expect(invRes.body.data[0].availableQty).toBe(100);
  });

  it('10-13. Sales Order reserves and dispatches inventory, reducing stock accurately', async () => {
    const soRes = await request(app)
      .post('/api/v1/sales-orders')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        customerId,
        warehouseId: warehouse1Id,
        items: [{ productId, quantity: 30, unitPrice: 25 }],
      });
    expect(soRes.status).toBe(201);
    soId = soRes.body.data._id;

    const reserveRes = await request(app)
      .post(`/api/v1/sales-orders/${soId}/reserve`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(reserveRes.status).toBe(200);

    const invAfterReserve = await request(app)
      .get(`/api/v1/inventory?productId=${productId}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(invAfterReserve.body.data[0].reservedQty).toBe(30);
    expect(invAfterReserve.body.data[0].availableQty).toBe(70);

    const dispatchRes = await request(app)
      .post(`/api/v1/sales-orders/${soId}/dispatch`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(dispatchRes.status).toBe(200);

    const invAfterDispatch = await request(app)
      .get(`/api/v1/inventory?productId=${productId}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(invAfterDispatch.body.data[0].onHandQty).toBe(70);
    expect(invAfterDispatch.body.data[0].reservedQty).toBe(0);
    expect(invAfterDispatch.body.data[0].availableQty).toBe(70);
  });

  it('14. Views complete batch traceability timeline', async () => {
    const traceRes = await request(app)
      .get(`/api/v1/batches/${batchId}/traceability`)
      .set('Authorization', `Bearer ${orgAToken}`);

    expect(traceRes.status).toBe(200);
    expect(traceRes.body.data.supplier.name).toBe('Global MedSupply');
    expect(traceRes.body.data.customerDispatches.length).toBe(1);
    expect(traceRes.body.data.customerDispatches[0].quantity).toBe(30);
    expect(traceRes.body.data.timeline.length).toBeGreaterThanOrEqual(3);
  });

  it('15-16. Creates recall, quarantines remaining stock, and blocks dispatch of recalled batch', async () => {
    const recallRes = await request(app)
      .post('/api/v1/recalls')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        batchId,
        reason: 'Temperature excursion detected in transit',
        severity: 'CRITICAL',
      });
    expect(recallRes.status).toBe(201);
    expect(recallRes.body.data.quarantinedQty).toBe(70);
    expect(recallRes.body.data.dispatchedQty).toBe(30);

    // Attempt to dispatch from recalled batch -> blocked
    const blockedDispatch = await request(app)
      .post('/api/v1/inventory/dispatch')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        productId,
        warehouseId: warehouse1Id,
        batchId,
        quantity: 5,
      });
    expect(blockedDispatch.status).toBe(409);
    expect(blockedDispatch.body.code).toBe('BATCH_NOT_ACTIVE');
  });

  it('17-18. Blocks unauthenticated requests and cross-tenant data access', async () => {
    const unauth = await request(app).get('/api/v1/products');
    expect(unauth.status).toBe(401);

    // Register Org B
    const orgB = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'Beta Logistics',
      name: 'Carl Owner',
      email: 'carl@betalogistics.test',
      password: 'Password123!',
    });
    expect(orgB.status).toBe(201);
    orgBToken = orgB.body.data.accessToken;

    // Org B cannot read Org A's product, batch, or inventory
    const crossProd = await request(app)
      .get(`/api/v1/products/${productId}`)
      .set('Authorization', `Bearer ${orgBToken}`);
    expect(crossProd.status).toBe(404);

    const crossBatch = await request(app)
      .get(`/api/v1/batches/${batchId}/traceability`)
      .set('Authorization', `Bearer ${orgBToken}`);
    expect(crossBatch.status).toBe(404);
  });

  it('19-20. Handles concurrent stock dispatch safely without negative inventory', async () => {
    // Receive 100 units into a fresh batch
    const rec = await request(app)
      .post('/api/v1/inventory/receive')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        productId,
        warehouseId: warehouse2Id,
        batchNumber: 'CONC-BATCH-1',
        quantity: 100,
      });
    expect(rec.status).toBe(201);

    // Fire two concurrent dispatches of 60 units each
    const [d1, d2] = await Promise.all([
      request(app)
        .post('/api/v1/inventory/dispatch')
        .set('Authorization', `Bearer ${orgAToken}`)
        .send({ productId, warehouseId: warehouse2Id, quantity: 60 }),
      request(app)
        .post('/api/v1/inventory/dispatch')
        .set('Authorization', `Bearer ${orgAToken}`)
        .send({ productId, warehouseId: warehouse2Id, quantity: 60 }),
    ]);

    const statuses = [d1.status, d2.status].sort();
    expect(statuses).toEqual([200, 409]);

    const invCheck = await request(app)
      .get(`/api/v1/inventory?productId=${productId}&warehouseId=${warehouse2Id}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(invCheck.body.data[0].onHandQty).toBe(40);
    expect(invCheck.body.data[0].availableQty).toBe(40);
  });
});
