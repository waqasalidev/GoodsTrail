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

describe('TraceFlow QA Security, IDOR, NoSQL Injection & Edge-Case Audit', () => {
  let orgAToken;
  let orgBToken;
  let viewerToken;
  let prodAId;
  let whAId;
  let poDraftId;

  it('sets up Org A (Owner + Viewer) and Org B (Owner)', async () => {
    const [regA, regB] = await Promise.all([
      request(app).post('/api/v1/auth/register').send({
        organizationName: 'QA Org A',
        name: 'QA Owner A',
        email: 'qaa@test.com',
        password: 'Password123!',
      }),
      request(app).post('/api/v1/auth/register').send({
        organizationName: 'QA Org B',
        name: 'QA Owner B',
        email: 'qab@test.com',
        password: 'Password123!',
      }),
    ]);
    orgAToken = regA.body.data.accessToken;
    orgBToken = regB.body.data.accessToken;

    await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        name: 'QA Viewer',
        email: 'qaview@test.com',
        password: 'Password123!',
        role: 'VIEWER',
      });
    const vLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'qaview@test.com',
      password: 'Password123!',
    });
    viewerToken = vLogin.body.data.accessToken;

    const [wh, prod, sup] = await Promise.all([
      request(app).post('/api/v1/warehouses').set('Authorization', `Bearer ${orgAToken}`).send({ name: 'QA WH', code: 'QA-W1' }),
      request(app).post('/api/v1/products').set('Authorization', `Bearer ${orgAToken}`).send({ name: 'QA Prod', sku: 'QA-P1' }),
      request(app).post('/api/v1/suppliers').set('Authorization', `Bearer ${orgAToken}`).send({ name: 'QA Sup' }),
    ]);
    whAId = wh.body.data._id;
    prodAId = prod.body.data._id;

    const po = await request(app).post('/api/v1/purchase-orders').set('Authorization', `Bearer ${orgAToken}`).send({
      supplierId: sup.body.data._id,
      warehouseId: whAId,
      items: [{ productId: prodAId, quantity: 5, unitPrice: 10 }],
    });
    poDraftId = po.body.data._id;
  }, 30000);

  it('blocks NoSQL operator injection on login and query parameters', async () => {
    const loginInj = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: { $ne: '' }, password: { $ne: '' } });
    expect(loginInj.status).toBe(400);

    const queryInj = await request(app)
      .get('/api/v1/products?search[$gt]=')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect([200, 400]).toContain(queryInj.status);
  });

  it('returns 400 INVALID_ID instead of 500 for malformed ObjectIds', async () => {
    const [p, w, b, f] = await Promise.all([
      request(app).get('/api/v1/products/not-a-valid-id').set('Authorization', `Bearer ${orgAToken}`),
      request(app).get('/api/v1/warehouses/not-a-valid-id').set('Authorization', `Bearer ${orgAToken}`),
      request(app).get('/api/v1/batches/not-a-valid-id').set('Authorization', `Bearer ${orgAToken}`),
      request(app).get('/api/v1/files/not-a-valid-id/download').set('Authorization', `Bearer ${orgAToken}`),
    ]);
    expect(p.status).toBe(400);
    expect(w.status).toBe(400);
    expect(b.status).toBe(400);
    expect(f.status).toBe(400);
  });

  it('blocks cross-tenant IDOR read/update/delete across Org A and Org B', async () => {
    const [getP, patchP, delP, getW, getPO] = await Promise.all([
      request(app).get(`/api/v1/products/${prodAId}`).set('Authorization', `Bearer ${orgBToken}`),
      request(app).patch(`/api/v1/products/${prodAId}`).set('Authorization', `Bearer ${orgBToken}`).send({ name: 'Hacked' }),
      request(app).delete(`/api/v1/products/${prodAId}`).set('Authorization', `Bearer ${orgBToken}`),
      request(app).get(`/api/v1/warehouses/${whAId}`).set('Authorization', `Bearer ${orgBToken}`),
      request(app).get(`/api/v1/purchase-orders/${poDraftId}`).set('Authorization', `Bearer ${orgBToken}`),
    ]);
    expect(getP.status).toBe(404);
    expect(patchP.status).toBe(404);
    expect(delP.status).toBe(404);
    expect(getW.status).toBe(404);
    expect(getPO.status).toBe(404);
  });

  it('prevents privilege escalation via /auth/me and enforces VIEWER RBAC', async () => {
    await request(app)
      .patch('/api/v1/auth/me')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ name: 'QA Viewer Updated', role: 'OWNER', accountStatus: 'ACTIVE' });

    const me = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${viewerToken}`);
    expect(me.status).toBe(200);
    const resolvedRole = me.body.data.role || me.body.data.user?.role;
    expect(resolvedRole).toBe('VIEWER');

    const [prodCreate, invAdj, orgPatch] = await Promise.all([
      request(app).post('/api/v1/products').set('Authorization', `Bearer ${viewerToken}`).send({ name: 'X', sku: 'X1' }),
      request(app).post('/api/v1/inventory/adjustments').set('Authorization', `Bearer ${viewerToken}`).send({
        productId: prodAId,
        warehouseId: whAId,
        direction: 'INCREASE',
        quantity: 1,
        reason: 'INITIAL_STOCK',
      }),
      request(app).patch('/api/v1/settings/organization').set('Authorization', `Bearer ${viewerToken}`).send({ name: 'Hijacked' }),
    ]);
    expect(prodCreate.status).toBe(403);
    expect(invAdj.status).toBe(403);
    expect(orgPatch.status).toBe(403);
  });

  it('includes Helmet security headers and safe 404 without stack trace', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.body.success).toBe(false);
    expect(res.body.stack).toBeUndefined();
  });

  it('rejects receiving a DRAFT purchase order and negative stock adjustment', async () => {
    const recDraft = await request(app)
      .post(`/api/v1/purchase-orders/${poDraftId}/receive`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ items: [{ productId: prodAId, quantity: 1 }] });
    expect(recDraft.status).toBe(409);

    const negAdj = await request(app)
      .post('/api/v1/inventory/adjustments')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        productId: prodAId,
        warehouseId: whAId,
        direction: 'DECREASE',
        quantity: 10,
        reason: 'MANUAL_ADJUSTMENT',
      });
    expect(negAdj.status).toBe(409);
  });
});
