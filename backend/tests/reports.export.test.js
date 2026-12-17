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

describe('TraceFlow Reports, Analytics & Data Export Suite', () => {
  let orgAToken;
  let orgBToken;
  let wh1Id;
  let wh2Id;
  let prodId;
  let supplierId;
  let customerId;
  let batchId;

  it('1. sets up Org A, Org B, warehouses, product, inventory, PO, SO, batch, and recall', async () => {
    const [regA, regB] = await Promise.all([
      request(app).post('/api/v1/auth/register').send({
        organizationName: 'ReportOrg A',
        name: 'Owner A',
        email: 'repa@test.com',
        password: 'Password123!',
      }),
      request(app).post('/api/v1/auth/register').send({
        organizationName: 'ReportOrg B',
        name: 'Owner B',
        email: 'repb@test.com',
        password: 'Password123!',
      }),
    ]);
    orgAToken = regA.body.data.accessToken;
    orgBToken = regB.body.data.accessToken;

    const [wh1, wh2, prod, sup, cust] = await Promise.all([
      request(app).post('/api/v1/warehouses').set('Authorization', `Bearer ${orgAToken}`).send({ name: 'WH One', code: 'RP-W1' }),
      request(app).post('/api/v1/warehouses').set('Authorization', `Bearer ${orgAToken}`).send({ name: 'WH Two', code: 'RP-W2' }),
      request(app).post('/api/v1/products').set('Authorization', `Bearer ${orgAToken}`).send({
        name: 'Report Widget',
        sku: 'RPT-001',
        category: 'Hardware',
        unitCost: 20,
        sellingPrice: 35,
        minStockLevel: 10,
      }),
      request(app).post('/api/v1/suppliers').set('Authorization', `Bearer ${orgAToken}`).send({
        name: 'Acme Supply',
        email: 'acme@supply.com',
      }),
      request(app).post('/api/v1/customers').set('Authorization', `Bearer ${orgAToken}`).send({
        name: 'Beta Corp',
        email: 'beta@corp.com',
      }),
    ]);
    expect(wh1.status).toBe(201);
    expect(wh2.status).toBe(201);
    expect(prod.status).toBe(201);
    expect(sup.status).toBe(201);
    expect(cust.status).toBe(201);

    wh1Id = wh1.body.data._id;
    wh2Id = wh2.body.data._id;
    prodId = prod.body.data._id;
    supplierId = sup.body.data._id;
    customerId = cust.body.data._id;

    // Add initial stock: 5 in WH1 (low stock), 20 in WH2
    const adj1 = await request(app).post('/api/v1/inventory/adjustments').set('Authorization', `Bearer ${orgAToken}`).send({
      productId: prodId,
      warehouseId: wh1Id,
      direction: 'INCREASE',
      quantity: 5,
      reason: 'INITIAL_STOCK',
    });
    expect(adj1.status).toBe(201);
    const adj2 = await request(app).post('/api/v1/inventory/adjustments').set('Authorization', `Bearer ${orgAToken}`).send({
      productId: prodId,
      warehouseId: wh2Id,
      direction: 'INCREASE',
      quantity: 20,
      reason: 'INITIAL_STOCK',
    });
    expect(adj2.status).toBe(201);

    // Purchase Order lifecycle
    const poRes = await request(app).post('/api/v1/purchase-orders').set('Authorization', `Bearer ${orgAToken}`).send({
      supplierId,
      warehouseId: wh2Id,
      items: [{ productId: prodId, quantity: 10, unitPrice: 20 }],
    });
    expect(poRes.status).toBe(201);
    const poId = poRes.body.data._id;
    await request(app).post(`/api/v1/purchase-orders/${poId}/submit`).set('Authorization', `Bearer ${orgAToken}`);
    await request(app).post(`/api/v1/purchase-orders/${poId}/approve`).set('Authorization', `Bearer ${orgAToken}`);
    const poRec = await request(app)
      .post(`/api/v1/purchase-orders/${poId}/receive`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ items: [{ productId: prodId, quantity: 10 }] });
    expect(poRec.status).toBe(200);

    // Sales Order lifecycle
    const soRes = await request(app).post('/api/v1/sales-orders').set('Authorization', `Bearer ${orgAToken}`).send({
      customerId,
      warehouseId: wh2Id,
      items: [{ productId: prodId, quantity: 5, unitPrice: 35 }],
    });
    expect(soRes.status).toBe(201);
    const soId = soRes.body.data._id;
    await request(app).post(`/api/v1/sales-orders/${soId}/confirm`).set('Authorization', `Bearer ${orgAToken}`);
    const soFul = await request(app)
      .post(`/api/v1/sales-orders/${soId}/fulfill`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ items: [{ productId: prodId, quantity: 5 }] });
    expect(soFul.status).toBe(200);

    // Expiring batch (not recalled) + Recalled batch
    const soon = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString();
    const expBatchRes = await request(app).post('/api/v1/batches').set('Authorization', `Bearer ${orgAToken}`).send({
      batchNumber: 'LOT-RPT-EXP',
      productId: prodId,
      warehouseId: wh2Id,
      quantity: 4,
      expiryDate: soon,
    });
    expect(expBatchRes.status).toBe(201);

    const batchRes = await request(app).post('/api/v1/batches').set('Authorization', `Bearer ${orgAToken}`).send({
      batchNumber: 'LOT-RPT-1',
      productId: prodId,
      warehouseId: wh2Id,
      quantity: 4,
      expiryDate: soon,
    });
    expect(batchRes.status).toBe(201);
    batchId = batchRes.body.data._id;

    const recallRes = await request(app).post('/api/v1/recalls').set('Authorization', `Bearer ${orgAToken}`).send({
      title: 'Report Recall Test',
      reason: 'Quality audit',
      severity: 'HIGH',
      status: 'DRAFT',
      batchId,
    });
    expect(recallRes.status).toBe(201);
    await request(app)
      .post(`/api/v1/recalls/${recallRes.body.data._id}/activate`)
      .set('Authorization', `Bearer ${orgAToken}`);
  });

  it('2. returns accurate inventory and valuation reports', async () => {
    const [invRes, valRes] = await Promise.all([
      request(app).get('/api/v1/reports/inventory').set('Authorization', `Bearer ${orgAToken}`),
      request(app).get('/api/v1/reports/valuation').set('Authorization', `Bearer ${orgAToken}`),
    ]);
    expect(invRes.status).toBe(200);
    // WH1: 5, WH2: 20 + 10 - 5 + 4 + 4 = 33 => total 38
    expect(invRes.body.meta.summary.totalOnHand).toBe(38);
    expect(invRes.body.meta.summary.totalValuation).toBe(760);
    expect(valRes.status).toBe(200);
    expect(valRes.body.meta.summary.totalValuation).toBe(760);
  });

  it('3. returns accurate stock-movements report', async () => {
    const res = await request(app).get('/api/v1/reports/stock-movements').set('Authorization', `Bearer ${orgAToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(4);
    expect(res.body.meta.summary.byType.length).toBeGreaterThan(0);
  });

  it('4. returns accurate sales report', async () => {
    const res = await request(app).get('/api/v1/reports/sales').set('Authorization', `Bearer ${orgAToken}`);
    expect(res.status).toBe(200);
    expect(res.body.meta.summary.totalOrders).toBe(1);
    expect(res.body.meta.summary.fulfilledCount).toBe(1);
    expect(res.body.meta.summary.totalSalesValue).toBe(175);
  });

  it('5. returns accurate purchases report', async () => {
    const res = await request(app).get('/api/v1/reports/purchases').set('Authorization', `Bearer ${orgAToken}`);
    expect(res.status).toBe(200);
    expect(res.body.meta.summary.totalOrders).toBe(1);
    expect(res.body.meta.summary.orderedQty).toBe(10);
    expect(res.body.meta.summary.receivedQty).toBe(10);
  });

  it('6. returns accurate warehouse and low-stock reports', async () => {
    const [whRes, lowRes] = await Promise.all([
      request(app).get('/api/v1/reports/warehouse').set('Authorization', `Bearer ${orgAToken}`),
      request(app).get('/api/v1/reports/low-stock').set('Authorization', `Bearer ${orgAToken}`),
    ]);
    expect(whRes.status).toBe(200);
    expect(whRes.body.data.length).toBe(2);
    expect(lowRes.status).toBe(200);
    expect(lowRes.body.data.length).toBe(1);
    expect(lowRes.body.data[0].warehouseCode).toBe('RP-W1');
  });

  it('7. returns accurate expiry and recalls reports', async () => {
    const [expRes, recRes] = await Promise.all([
      request(app).get('/api/v1/reports/expiry').set('Authorization', `Bearer ${orgAToken}`),
      request(app).get('/api/v1/reports/recalls').set('Authorization', `Bearer ${orgAToken}`),
    ]);
    expect(expRes.status).toBe(200);
    expect(expRes.body.meta.summary.totalBatches).toBe(1);
    expect(recRes.status).toBe(200);
    expect(recRes.body.meta.summary.totalRecalls).toBe(1);
    expect(recRes.body.meta.summary.totalQuarantined).toBe(4);
  });

  it('8. enforces date range filters on movement and order reports', async () => {
    const futureRes = await request(app)
      .get('/api/v1/reports/sales?startDate=2099-01-01&endDate=2099-12-31')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(futureRes.status).toBe(200);
    expect(futureRes.body.data.length).toBe(0);

    const today = new Date().toISOString().slice(0, 10);
    const todayRes = await request(app)
      .get(`/api/v1/reports/sales?startDate=${today}&endDate=${today}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(todayRes.status).toBe(200);
    expect(todayRes.body.data.length).toBe(1);
  });

  it('9. enforces warehouse filters', async () => {
    const res = await request(app)
      .get(`/api/v1/reports/inventory?warehouseId=${wh1Id}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(1);
    expect(res.body.meta.summary.totalOnHand).toBe(5);
  });

  it('10. enforces cross-tenant isolation on reports', async () => {
    const [invB, salesB, recB] = await Promise.all([
      request(app).get('/api/v1/reports/inventory').set('Authorization', `Bearer ${orgBToken}`),
      request(app).get('/api/v1/reports/sales').set('Authorization', `Bearer ${orgBToken}`),
      request(app).get('/api/v1/reports/recalls').set('Authorization', `Bearer ${orgBToken}`),
    ]);
    expect(invB.status).toBe(200);
    expect(invB.body.data.length).toBe(0);
    expect(salesB.body.data.length).toBe(0);
    expect(recB.body.data.length).toBe(0);
  });

  it('11. exports CSV report with tenant-scoped data', async () => {
    const res = await request(app)
      .get('/api/v1/reports/inventory/export?format=csv')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.text).toContain('RPT-001');
  });

  it('12. exports valid PDF report and rejects invalid report type or format', async () => {
    const pdfRes = await request(app)
      .get('/api/v1/reports/inventory/export?format=pdf')
      .set('Authorization', `Bearer ${orgAToken}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(pdfRes.body.slice(0, 5).toString('utf8')).toBe('%PDF-');

    const badType = await request(app)
      .get('/api/v1/reports/unknown/export?format=csv')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(badType.status).toBe(400);

    const badFmt = await request(app)
      .get('/api/v1/reports/inventory/export?format=xlsx')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(badFmt.status).toBe(400);
  });
});
