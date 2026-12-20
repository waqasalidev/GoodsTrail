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

describe('Phase 4: Employee Inventory Portal & Security Suite', () => {
  let ownerAToken;
  let empAToken;
  let orgBToken;
  let orgAId;
  let wh1Id;
  let prodId;

  it('sets up Org A (Owner + Employee), Org B, warehouse, product with unitCost, and stock', async () => {
    const [regA, regB] = await Promise.all([
      request(app).post('/api/v1/auth/register').send({
        organizationName: 'EmpPortal Org A',
        name: 'Owner A',
        email: 'epowner@test.com',
        password: 'Password123!',
      }),
      request(app).post('/api/v1/auth/register').send({
        organizationName: 'EmpPortal Org B',
        name: 'Owner B',
        email: 'epownerb@test.com',
        password: 'Password123!',
      }),
    ]);
    ownerAToken = regA.body.data.accessToken;
    orgAId = regA.body.data.organization._id;
    orgBToken = regB.body.data.accessToken;

    const [wh, prod] = await Promise.all([
      request(app).post('/api/v1/warehouses').set('Authorization', `Bearer ${ownerAToken}`).send({ name: 'Emp WH', code: 'EMP-W1' }),
      request(app).post('/api/v1/products').set('Authorization', `Bearer ${ownerAToken}`).send({
        name: 'Secret Cost Widget',
        sku: 'EP-100',
        barcode: '8909998887771',
        unitCost: 99.5,
        sellingPrice: 150,
        minStockLevel: 5,
      }),
    ]);
    wh1Id = wh.body.data._id;
    prodId = prod.body.data._id;

    await request(app).post('/api/v1/users').set('Authorization', `Bearer ${ownerAToken}`).send({
      name: 'Staff Member',
      email: 'staff@test.com',
      password: 'Password123!',
      role: 'EMPLOYEE',
    });
    const empLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'staff@test.com',
      password: 'Password123!',
    });
    empAToken = empLogin.body.data.accessToken;
  }, 30000);

  it('allows employee authorized stock receive, issue, dashboard, product lookup & hides unitCost/totalValue', async () => {
    const rec = await request(app)
      .post('/api/v1/inventory/receive')
      .set('Authorization', `Bearer ${empAToken}`)
      .send({ productId: prodId, warehouseId: wh1Id, quantity: 20, reason: 'Employee receipt' });
    expect(rec.status).toBe(201);

    const disp = await request(app)
      .post('/api/v1/inventory/dispatch')
      .set('Authorization', `Bearer ${empAToken}`)
      .send({ productId: prodId, warehouseId: wh1Id, quantity: 5, reason: 'Employee issue' });
    expect(disp.status).toBe(200);

    const [dash, empProds, stdProds, invSum, empWh, movs] = await Promise.all([
      request(app).get('/api/v1/employee/dashboard').set('Authorization', `Bearer ${empAToken}`),
      request(app).get('/api/v1/employee/products?search=EP-100').set('Authorization', `Bearer ${empAToken}`),
      request(app).get('/api/v1/products').set('Authorization', `Bearer ${empAToken}`),
      request(app).get('/api/v1/inventory/summary').set('Authorization', `Bearer ${empAToken}`),
      request(app).get('/api/v1/employee/warehouses').set('Authorization', `Bearer ${empAToken}`),
      request(app).get('/api/v1/inventory/movements').set('Authorization', `Bearer ${empAToken}`),
    ]);

    expect(dash.status).toBe(200);
    expect(dash.body.data.kpis.totalAvailableUnits).toBe(15);
    expect(JSON.stringify(dash.body.data)).not.toContain('99.5');

    expect(empProds.status).toBe(200);
    expect(empProds.body.data[0].availableQty).toBe(15);
    expect(empProds.body.data[0].unitCost).toBeUndefined();
    expect(empProds.body.meta.total).toBe(1);
    expect(Array.isArray(empProds.body.meta.categories)).toBe(true);

    // Pagination, stock filter, sorting & employee product detail endpoint
    const [pagedRes, outRes, detailRes, crossDetail] = await Promise.all([
      request(app)
        .get('/api/v1/employee/products?page=1&limit=1&sortBy=stock&sortOrder=desc&stockStatus=IN_STOCK')
        .set('Authorization', `Bearer ${empAToken}`),
      request(app)
        .get('/api/v1/employee/products?stockStatus=OUT_OF_STOCK')
        .set('Authorization', `Bearer ${empAToken}`),
      request(app)
        .get(`/api/v1/employee/products/${prodId}`)
        .set('Authorization', `Bearer ${empAToken}`),
      request(app)
        .get(`/api/v1/employee/products/${prodId}`)
        .set('Authorization', `Bearer ${orgBToken}`),
    ]);

    expect(pagedRes.status).toBe(200);
    expect(pagedRes.body.data.length).toBe(1);
    expect(pagedRes.body.meta.page).toBe(1);
    expect(outRes.status).toBe(200);
    expect(outRes.body.data.length).toBe(0);

    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.product.availableQty).toBe(15);
    expect(detailRes.body.data.product.unitCost).toBeUndefined();
    expect(JSON.stringify(detailRes.body.data)).not.toContain('99.5');
    expect(detailRes.body.data.warehouseStock.length).toBe(1);
    expect(detailRes.body.data.recentMovements.length).toBeGreaterThanOrEqual(2);
    expect(crossDetail.status).toBe(404);

    expect(stdProds.status).toBe(200);
    expect(stdProds.body.data[0].unitCost).toBeUndefined();

    expect(invSum.status).toBe(200);
    expect(invSum.body.data.totalValue).toBeUndefined();

    expect(empWh.status).toBe(200);
    expect(empWh.body.data[0].totalAvailableUnits).toBe(15);

    expect(movs.status).toBe(200);
    expect(movs.body.data.length).toBeGreaterThanOrEqual(2);
  });

  it('blocks employee from owner/admin APIs and blocks cross-tenant access', async () => {
    const [adj, rep, orgPatch, prodCreate, usersList, crossTenant] = await Promise.all([
      request(app).post('/api/v1/inventory/adjustments').set('Authorization', `Bearer ${empAToken}`).send({
        productId: prodId,
        warehouseId: wh1Id,
        direction: 'INCREASE',
        quantity: 5,
        reason: 'CORRECTION',
      }),
      request(app).get('/api/v1/reports/inventory').set('Authorization', `Bearer ${empAToken}`),
      request(app).patch('/api/v1/settings/organization').set('Authorization', `Bearer ${empAToken}`).send({ name: 'Hack' }),
      request(app).post('/api/v1/products').set('Authorization', `Bearer ${empAToken}`).send({ name: 'Hack', sku: 'HK-1' }),
      request(app).get('/api/v1/users').set('Authorization', `Bearer ${empAToken}`),
      request(app).get('/api/v1/employee/dashboard').set('Authorization', `Bearer ${orgBToken}`).set('x-organization-id', orgAId),
    ]);

    expect(adj.status).toBe(403);
    expect(rep.status).toBe(403);
    expect(orgPatch.status).toBe(403);
    expect(prodCreate.status).toBe(403);
    expect(usersList.status).toBe(403);
    expect(crossTenant.status).toBe(403);
  });
});
