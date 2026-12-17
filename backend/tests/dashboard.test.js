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

describe('TraceFlow Dashboard & Analytics API Suite', () => {
  let orgAToken;
  let orgBToken;
  let wh1Id;
  let wh2Id;
  let prodLowId;
  let prodHealthyId;

  it('rejects unauthenticated requests and returns zeroed KPIs on empty organization', async () => {
    const unauth = await request(app).get('/api/v1/dashboard/overview');
    expect(unauth.status).toBe(401);

    const regA = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'DashOrg A',
      name: 'Dash Owner A',
      email: 'dasha@test.com',
      password: 'Password123!',
    });
    orgAToken = regA.body.data.accessToken;

    const regB = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'DashOrg B',
      name: 'Dash Owner B',
      email: 'dashb@test.com',
      password: 'Password123!',
    });
    orgBToken = regB.body.data.accessToken;

    const emptyOverview = await request(app)
      .get('/api/v1/dashboard/overview')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(emptyOverview.status).toBe(200);
    expect(emptyOverview.body.data.kpis.totalProducts).toBe(0);
    expect(emptyOverview.body.data.kpis.totalInventoryUnits).toBe(0);
    expect(emptyOverview.body.data.kpis.totalInventoryValue).toBe(0);
  });

  it('computes accurate KPIs, low-stock alerts, warehouse/date filters, and enforces tenant isolation', async () => {
    const [wh1, wh2, pLow, pHealthy, sup] = await Promise.all([
      request(app).post('/api/v1/warehouses').set('Authorization', `Bearer ${orgAToken}`).send({ name: 'WH1', code: 'W1' }),
      request(app).post('/api/v1/warehouses').set('Authorization', `Bearer ${orgAToken}`).send({ name: 'WH2', code: 'W2' }),
      request(app).post('/api/v1/products').set('Authorization', `Bearer ${orgAToken}`).send({
        name: 'Low Item',
        sku: 'LOW-1',
        category: 'Pharma',
        unitCost: 10,
        minStockLevel: 20,
      }),
      request(app).post('/api/v1/products').set('Authorization', `Bearer ${orgAToken}`).send({
        name: 'Healthy Item',
        sku: 'HLT-1',
        category: 'Logistics',
        unitCost: 5,
        minStockLevel: 10,
      }),
      request(app).post('/api/v1/suppliers').set('Authorization', `Bearer ${orgAToken}`).send({ name: 'Sup 1' }),
    ]);

    wh1Id = wh1.body.data._id;
    wh2Id = wh2.body.data._id;
    prodLowId = pLow.body.data._id;
    prodHealthyId = pHealthy.body.data._id;

    // Receive 15 of Low Item into WH1 (<= min 20 -> LOW_STOCK, value = 150)
    await request(app).post('/api/v1/inventory/receive').set('Authorization', `Bearer ${orgAToken}`).send({
      productId: prodLowId,
      warehouseId: wh1Id,
      quantity: 15,
    });

    // Receive 100 of Healthy Item into WH2 (> min 10 -> HEALTHY, value = 500)
    await request(app).post('/api/v1/inventory/receive').set('Authorization', `Bearer ${orgAToken}`).send({
      productId: prodHealthyId,
      warehouseId: wh2Id,
      quantity: 100,
    });

    // Create 1 pending PO
    await request(app).post('/api/v1/purchase-orders').set('Authorization', `Bearer ${orgAToken}`).send({
      supplierId: sup.body.data._id,
      warehouseId: wh1Id,
      items: [{ productId: prodLowId, quantity: 10, unitPrice: 10 }],
    });

    // Verify Overview KPIs
    const ov = await request(app).get('/api/v1/dashboard/overview').set('Authorization', `Bearer ${orgAToken}`);
    expect(ov.status).toBe(200);
    expect(ov.body.data.kpis.totalProducts).toBe(2);
    expect(ov.body.data.kpis.totalWarehouses).toBe(2);
    expect(ov.body.data.kpis.totalInventoryUnits).toBe(115);
    expect(ov.body.data.kpis.totalInventoryValue).toBe(650);
    expect(ov.body.data.kpis.lowStockProducts).toBe(1);
    expect(ov.body.data.kpis.pendingPurchaseOrders).toBe(1);

    // Warehouse filter (WH1 only -> 15 units, $150)
    const ovWh1 = await request(app)
      .get(`/api/v1/dashboard/overview?warehouseId=${wh1Id}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(ovWh1.body.data.kpis.totalInventoryUnits).toBe(15);
    expect(ovWh1.body.data.kpis.totalInventoryValue).toBe(150);

    // Low-stock endpoint
    const lowRes = await request(app).get('/api/v1/dashboard/low-stock').set('Authorization', `Bearer ${orgAToken}`);
    expect(lowRes.status).toBe(200);
    expect(lowRes.body.data.length).toBe(1);
    expect(lowRes.body.data[0].sku).toBe('LOW-1');
    expect(lowRes.body.data[0].alertStatus).toBe('LOW_STOCK');

    // Inventory Summary, Order Summary, Stock Movements, Recent Activity
    const [invSum, ordSum, movRes, actRes] = await Promise.all([
      request(app).get('/api/v1/dashboard/inventory-summary').set('Authorization', `Bearer ${orgAToken}`),
      request(app).get('/api/v1/dashboard/order-summary').set('Authorization', `Bearer ${orgAToken}`),
      request(app).get('/api/v1/dashboard/stock-movements').set('Authorization', `Bearer ${orgAToken}`),
      request(app).get('/api/v1/dashboard/recent-activity').set('Authorization', `Bearer ${orgAToken}`),
    ]);
    expect(invSum.status).toBe(200);
    expect(invSum.body.data.valueByWarehouse.length).toBe(2);
    expect(ordSum.status).toBe(200);
    expect(ordSum.body.data.purchaseOrdersByStatus.length).toBe(1);
    expect(movRes.status).toBe(200);
    expect(movRes.body.data.trends.length).toBe(1);
    expect(actRes.status).toBe(200);
    expect(actRes.body.data.length).toBeGreaterThanOrEqual(2);

    // Future date filter -> 0 movements
    const futureMov = await request(app)
      .get('/api/v1/dashboard/stock-movements?startDate=2099-01-01')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(futureMov.body.data.trends.length).toBe(0);

    // Invalid filter rejected
    const badFilter = await request(app)
      .get('/api/v1/dashboard/overview?warehouseId=invalid-id')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(badFilter.status).toBe(400);

    // Tenant isolation: Org B sees 0
    const orgBOv = await request(app).get('/api/v1/dashboard/overview').set('Authorization', `Bearer ${orgBToken}`);
    expect(orgBOv.body.data.kpis.totalProducts).toBe(0);
    expect(orgBOv.body.data.kpis.totalInventoryUnits).toBe(0);
  }, 15000);
});
