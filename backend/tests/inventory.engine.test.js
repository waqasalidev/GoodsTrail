import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { StockMovement } from '../src/modules/stockMovements/stockMovement.model.js';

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

describe('TraceFlow Inventory Engine & Ledger Suite', () => {
  let orgAToken;
  let orgBToken;
  let prodId;
  let whId;
  let invId;
  let movId;

  it('1-3. Creates initial stock, increases, and decreases stock with ledger balances', async () => {
    const regA = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'InvOrg A',
      name: 'Owner A',
      email: 'inva@test.com',
      password: 'Password123!',
    });
    orgAToken = regA.body.data.accessToken;

    const regB = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'InvOrg B',
      name: 'Owner B',
      email: 'invb@test.com',
      password: 'Password123!',
    });
    orgBToken = regB.body.data.accessToken;

    const [wh, prod] = await Promise.all([
      request(app).post('/api/v1/warehouses').set('Authorization', `Bearer ${orgAToken}`).send({ name: 'Inv WH', code: 'INV-1' }),
      request(app).post('/api/v1/products').set('Authorization', `Bearer ${orgAToken}`).send({ name: 'Inv Item', sku: 'INV-P1', reorderLevel: 20, unitCost: 10 }),
    ]);
    whId = wh.body.data._id;
    prodId = prod.body.data._id;

    // 1. Initial stock: +50
    const init = await request(app)
      .post('/api/v1/inventory/adjustments')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        productId: prodId,
        warehouseId: whId,
        direction: 'INCREASE',
        quantity: 50,
        reason: 'INITIAL_STOCK',
        notes: 'Opening balance',
      });
    expect(init.status).toBe(201);
    expect(init.body.data.inventory.onHandQty).toBe(50);
    expect(init.body.data.movement.type).toBe('INITIAL_STOCK');
    expect(init.body.data.movement.quantityBefore).toBe(0);
    expect(init.body.data.movement.quantityAfter).toBe(50);
    invId = init.body.data.inventory._id;
    movId = init.body.data.movement._id;

    // 2. Increase: +60 -> 110
    const inc = await request(app)
      .post('/api/v1/inventory/adjustments')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        productId: prodId,
        warehouseId: whId,
        direction: 'INCREASE',
        quantity: 60,
        reason: 'FOUND_STOCK',
      });
    expect(inc.status).toBe(201);
    expect(inc.body.data.inventory.onHandQty).toBe(110);

    // 3. Decrease: -10 -> 100
    const dec = await request(app)
      .post('/api/v1/inventory/adjustments')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        productId: prodId,
        warehouseId: whId,
        direction: 'DECREASE',
        quantity: 10,
        reason: 'DAMAGED_STOCK',
      });
    expect(dec.status).toBe(201);
    expect(dec.body.data.inventory.onHandQty).toBe(100);
    expect(dec.body.data.movement.type).toBe('DAMAGED');
  }, 15000);

  it('4-5, 7. Rejects insufficient stock / negative inventory and handles idempotency keys', async () => {
    const overDec = await request(app)
      .post('/api/v1/inventory/adjustments')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        productId: prodId,
        warehouseId: whId,
        direction: 'DECREASE',
        quantity: 500,
        reason: 'STOCK_CORRECTION',
      });
    expect(overDec.status).toBe(409);
    expect(overDec.body.code).toBe('INSUFFICIENT_STOCK');

    // Idempotent adjustment
    const key = 'adj-idem-100';
    const r1 = await request(app)
      .post('/api/v1/inventory/adjustments')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        productId: prodId,
        warehouseId: whId,
        direction: 'INCREASE',
        quantity: 20,
        reason: 'STOCK_CORRECTION',
        idempotencyKey: key,
      });
    expect(r1.status).toBe(201);

    const r2 = await request(app)
      .post('/api/v1/inventory/adjustments')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        productId: prodId,
        warehouseId: whId,
        direction: 'INCREASE',
        quantity: 20,
        reason: 'STOCK_CORRECTION',
        idempotencyKey: key,
      });
    expect(r2.status).toBe(200);

    const check = await request(app)
      .get(`/api/v1/inventory/${invId}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(check.body.data.onHandQty).toBe(120);
  });

  it('8-9. Reserves and releases stock atomically', async () => {
    const res = await request(app)
      .post('/api/v1/inventory/reserve')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ productId: prodId, warehouseId: whId, quantity: 40 });
    expect(res.status).toBe(200);
    expect(res.body.data.inventory.reservedQty).toBe(40);
    expect(res.body.data.inventory.availableQty).toBe(80);

    const rel = await request(app)
      .post('/api/v1/inventory/release')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ productId: prodId, warehouseId: whId, quantity: 20 });
    expect(rel.status).toBe(200);
    expect(rel.body.data.inventory.reservedQty).toBe(20);
    expect(rel.body.data.inventory.availableQty).toBe(100);
  });

  it('6, 10-12. Enforces concurrency safety, immutable ledger, cross-tenant isolation, and ledger reconciliation', async () => {
    // Currently availableQty = 100, onHandQty = 120, reservedQty = 20.
    // Fire 5 concurrent decreases of 30 units each -> at most 3 can succeed (leaving 10 available)!
    const results = await Promise.all(
      Array.from({ length: 5 }).map(() =>
        request(app)
          .post('/api/v1/inventory/adjustments')
          .set('Authorization', `Bearer ${orgAToken}`)
          .send({
            productId: prodId,
            warehouseId: whId,
            direction: 'DECREASE',
            quantity: 30,
            reason: 'STOCK_CORRECTION',
          })
      )
    );
    const successes = results.filter((r) => r.status === 201).length;
    const conflicts = results.filter((r) => r.status === 409).length;
    expect(successes).toBeGreaterThanOrEqual(1);
    expect(successes).toBeLessThanOrEqual(3);
    expect(successes + conflicts).toBe(5);

    const invAfter = await request(app)
      .get(`/api/v1/inventory/${invId}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(invAfter.body.data.availableQty).toBe(100 - successes * 30);
    expect(invAfter.body.data.onHandQty).toBe(120 - successes * 30);
    expect(invAfter.body.data.availableQty).toBeGreaterThanOrEqual(0);

    // 10. Immutable StockMovement ledger: Mongoose update/delete throws, HTTP PATCH/DELETE returns 404
    await expect(
      StockMovement.updateOne({ _id: movId }, { $set: { quantity: 999 } })
    ).rejects.toThrow(/immutable/);
    await expect(StockMovement.deleteOne({ _id: movId })).rejects.toThrow(/immutable/);

    const httpMutate = await request(app)
      .patch(`/api/v1/inventory/movements/${movId}`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ quantity: 999 });
    expect(httpMutate.status).toBe(404);

    // 11. Cross-tenant access rejected
    const crossInv = await request(app)
      .get(`/api/v1/inventory/${invId}`)
      .set('Authorization', `Bearer ${orgBToken}`);
    expect(crossInv.status).toBe(404);

    // 12. Ledger reconciliation: sum of IN/OUT movements === onHandQty (30)
    const movsRes = await request(app)
      .get(`/api/v1/inventory/movements?productId=${prodId}&limit=100`)
      .set('Authorization', `Bearer ${orgAToken}`);
    const ledgerNet = movsRes.body.data
      .filter((m) => m.direction === 'IN' || m.direction === 'OUT')
      .reduce((sum, m) => sum + m.quantity, 0);
    expect(ledgerNet).toBe(invAfter.body.data.onHandQty);
  });
});
