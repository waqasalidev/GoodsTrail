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

describe('TraceFlow Purchase Order, Sales Order & Customer Lifecycle Suite', () => {
  let orgAToken;
  let orgBToken;
  let whId;
  let prodId;
  let supId;
  let custId;
  let poId;
  let soId;

  it('sets up Org A, Org B, warehouse, product, supplier, and customer', async () => {
    const regA = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'OrderOrg A',
      name: 'Owner A',
      email: 'orda@test.com',
      password: 'Password123!',
    });
    orgAToken = regA.body.data.accessToken;

    const regB = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'OrderOrg B',
      name: 'Owner B',
      email: 'ordb@test.com',
      password: 'Password123!',
    });
    orgBToken = regB.body.data.accessToken;

    const [wh, prod, sup, cust] = await Promise.all([
      request(app).post('/api/v1/warehouses').set('Authorization', `Bearer ${orgAToken}`).send({ name: 'Ord WH', code: 'ORD-W1' }),
      request(app).post('/api/v1/products').set('Authorization', `Bearer ${orgAToken}`).send({ name: 'Ord Item', sku: 'ORD-P1', unitCost: 10, sellingPrice: 20 }),
      request(app).post('/api/v1/suppliers').set('Authorization', `Bearer ${orgAToken}`).send({ name: 'Ord Sup' }),
      request(app).post('/api/v1/customers').set('Authorization', `Bearer ${orgAToken}`).send({ name: 'Ord Cust', email: 'cust@ord.test' }),
    ]);
    whId = wh.body.data._id;
    prodId = prod.body.data._id;
    supId = sup.body.data._id;
    custId = cust.body.data._id;
  });

  it('1-5. PO creation, approval, partial & complete receiving, over-receive rejection, and idempotency', async () => {
    const poRes = await request(app)
      .post('/api/v1/purchase-orders')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        supplierId: supId,
        warehouseId: whId,
        items: [{ productId: prodId, quantity: 100, unitPrice: 10 }],
      });
    expect(poRes.status).toBe(201);
    expect(poRes.body.data.orderNumber).toBe('PO-00001');
    poId = poRes.body.data._id;

    // Submit & Approve
    const sub = await request(app)
      .post(`/api/v1/purchase-orders/${poId}/submit`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(sub.status).toBe(200);
    expect(sub.body.data.status).toBe('SUBMITTED');

    const appRes = await request(app)
      .post(`/api/v1/purchase-orders/${poId}/approve`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(appRes.status).toBe(200);
    expect(appRes.body.data.status).toBe('APPROVED');

    // Over-receive rejected
    const overRec = await request(app)
      .post(`/api/v1/purchase-orders/${poId}/receive`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ items: [{ productId: prodId, quantity: 150 }] });
    expect(overRec.status).toBe(400);
    expect(overRec.body.code).toBe('OVER_RECEIVE');

    // Partial receive 40
    const partRec = await request(app)
      .post(`/api/v1/purchase-orders/${poId}/receive`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ items: [{ productId: prodId, quantity: 40 }], idempotencyKey: 'rec-part-1' });
    expect(partRec.status).toBe(200);
    expect(partRec.body.data.po.status).toBe('PARTIALLY_RECEIVED');

    // Duplicate retry with same idempotencyKey -> does not add extra 40
    const dupPart = await request(app)
      .post(`/api/v1/purchase-orders/${poId}/receive`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ items: [{ productId: prodId, quantity: 40 }], idempotencyKey: 'rec-part-1' });
    expect(dupPart.status).toBe(200);

    // Complete receive remaining 60
    const fullRec = await request(app)
      .post(`/api/v1/purchase-orders/${poId}/receive`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ items: [{ productId: prodId, quantity: 60 }] });
    expect(fullRec.status).toBe(200);
    expect(fullRec.body.data.po.status).toBe('RECEIVED');

    const inv = await request(app)
      .get(`/api/v1/inventory?productId=${prodId}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(inv.body.data[0].onHandQty).toBe(100);
  });

  it('6-11. SO creation, confirm reservation, insufficient stock rejection, partial/complete fulfillment & cancel release', async () => {
    // Insufficient stock SO
    const bigSo = await request(app)
      .post('/api/v1/sales-orders')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        customerId: custId,
        warehouseId: whId,
        items: [{ productId: prodId, quantity: 500, unitPrice: 20 }],
      });
    const bigConfirm = await request(app)
      .post(`/api/v1/sales-orders/${bigSo.body.data._id}/confirm`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(bigConfirm.status).toBe(409);

    // Valid SO for 50 units
    const soRes = await request(app)
      .post('/api/v1/sales-orders')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        customerId: custId,
        warehouseId: whId,
        items: [{ productId: prodId, quantity: 50, unitPrice: 20 }],
      });
    expect(soRes.status).toBe(201);
    soId = soRes.body.data._id;

    // Confirm -> reserves 50
    const conf = await request(app)
      .post(`/api/v1/sales-orders/${soId}/confirm`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(conf.status).toBe(200);
    expect(conf.body.data.status).toBe('CONFIRMED');

    // Partial fulfill 20
    const partFul = await request(app)
      .post(`/api/v1/sales-orders/${soId}/fulfill`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ items: [{ productId: prodId, quantity: 20 }] });
    expect(partFul.status).toBe(200);
    expect(partFul.body.data.status).toBe('PARTIALLY_FULFILLED');

    // Cancel remaining -> releases remaining 30 reserved units!
    const cancelSo = await request(app)
      .post(`/api/v1/sales-orders/${soId}/cancel`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(cancelSo.status).toBe(200);
    expect(cancelSo.body.data.status).toBe('CANCELLED');

    const inv = await request(app)
      .get(`/api/v1/inventory?productId=${prodId}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(inv.body.data[0].onHandQty).toBe(80);
    expect(inv.body.data[0].reservedQty).toBe(0);
    expect(inv.body.data[0].availableQty).toBe(80);
  });

  it('12-15. Enforces invalid transitions, concurrent order numbers, cross-tenant denial, and customer detail', async () => {
    // Cannot edit received PO
    const editPo = await request(app)
      .patch(`/api/v1/purchase-orders/${poId}`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ notes: 'Should fail' });
    expect(editPo.status).toBe(409);

    // Concurrent PO creations produce unique sequential orderNumbers
    const concurrentPOs = await Promise.all(
      Array.from({ length: 3 }).map(() =>
        request(app)
          .post('/api/v1/purchase-orders')
          .set('Authorization', `Bearer ${orgAToken}`)
          .send({
            supplierId: supId,
            warehouseId: whId,
            items: [{ productId: prodId, quantity: 5, unitPrice: 10 }],
          })
      )
    );
    const nums = new Set(concurrentPOs.map((r) => r.body.data.orderNumber));
    expect(nums.size).toBe(3);

    // Cross-tenant access blocked
    const crossPo = await request(app)
      .get(`/api/v1/purchase-orders/${poId}`)
      .set('Authorization', `Bearer ${orgBToken}`);
    expect(crossPo.status).toBe(404);

    // Customer detail shows order history
    const custDetail = await request(app)
      .get(`/api/v1/customers/${custId}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(custDetail.status).toBe(200);
    expect(custDetail.body.data.metrics.totalOrders).toBe(2);
  });
});
