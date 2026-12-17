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

describe('TraceFlow Warehouse & Supplier Management Suite', () => {
  let orgAToken;
  let orgBToken;
  let viewerToken;
  let whId;
  let supId;
  let prodId;

  it('sets up Org A (Owner, Viewer) and Org B (Owner)', async () => {
    const regA = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'WhOrg A',
      name: 'Owner A',
      email: 'wha@test.com',
      password: 'Password123!',
    });
    orgAToken = regA.body.data.accessToken;

    const regB = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'WhOrg B',
      name: 'Owner B',
      email: 'whb@test.com',
      password: 'Password123!',
    });
    orgBToken = regB.body.data.accessToken;

    await request(app).post('/api/v1/users').set('Authorization', `Bearer ${orgAToken}`).send({
      name: 'Wh Viewer',
      email: 'whviewer@test.com',
      password: 'Password123!',
      role: 'VIEWER',
    });
    const vLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'whviewer@test.com',
      password: 'Password123!',
    });
    viewerToken = vLogin.body.data.accessToken;
  }, 15000);

  it('1-2. Warehouse CRUD & duplicate code rejection', async () => {
    const res = await request(app)
      .post('/api/v1/warehouses')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        name: 'Central Depot',
        code: 'CEN-01',
        type: 'MAIN',
        address: { city: 'Austin', country: 'USA' },
        contactPerson: 'Sam Manager',
        email: 'sam@wha.test',
      });
    expect(res.status).toBe(201);
    whId = res.body.data._id;

    const dup = await request(app)
      .post('/api/v1/warehouses')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ name: 'Another', code: 'CEN-01' });
    expect(dup.status).toBe(409);

    const upd = await request(app)
      .patch(`/api/v1/warehouses/${whId}`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ contactPerson: 'Sam Updated' });
    expect(upd.status).toBe(200);
    expect(upd.body.data.contactPerson).toBe('Sam Updated');
  });

  it('3-4. Supplier CRUD & invalid email rejection', async () => {
    const badEmail = await request(app)
      .post('/api/v1/suppliers')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ name: 'Bad Supplier', email: 'not-an-email' });
    expect(badEmail.status).toBe(400);

    const sup = await request(app)
      .post('/api/v1/suppliers')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        name: 'Acme Pharma Supply',
        contactName: 'Jane Vendor',
        email: 'jane@acmepharma.test',
        paymentTerms: 'Net 45',
      });
    expect(sup.status).toBe(201);
    supId = sup.body.data._id;
  });

  it('5-10. Search, pagination, RBAC, cross-tenant denial, detail metrics, safe archival & audit logs', async () => {
    // RBAC: Viewer cannot create warehouse or supplier
    const vWh = await request(app)
      .post('/api/v1/warehouses')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ name: 'Blocked WH', code: 'BLK-1' });
    expect(vWh.status).toBe(403);

    // Cross-tenant access blocked
    const crossWh = await request(app)
      .get(`/api/v1/warehouses/${whId}`)
      .set('Authorization', `Bearer ${orgBToken}`);
    expect(crossWh.status).toBe(404);

    const crossSup = await request(app)
      .get(`/api/v1/suppliers/${supId}`)
      .set('Authorization', `Bearer ${orgBToken}`);
    expect(crossSup.status).toBe(404);

    // Create product, PO, and receive stock into WH to verify detail metrics
    const prod = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ name: 'Test Vial', sku: 'VIAL-1', unitCost: 20, minStockLevel: 5 });
    prodId = prod.body.data._id;

    const po = await request(app)
      .post('/api/v1/purchase-orders')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        supplierId: supId,
        warehouseId: whId,
        items: [{ productId: prodId, quantity: 10, unitPrice: 20 }],
      });
    await request(app)
      .post(`/api/v1/purchase-orders/${po.body.data._id}/approve`)
      .set('Authorization', `Bearer ${orgAToken}`);
    await request(app)
      .post(`/api/v1/purchase-orders/${po.body.data._id}/receive`)
      .set('Authorization', `Bearer ${orgAToken}`);

    // Verify Warehouse Detail metrics
    const whDetail = await request(app)
      .get(`/api/v1/warehouses/${whId}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(whDetail.status).toBe(200);
    expect(whDetail.body.data.metrics.totalProducts).toBe(1);
    expect(whDetail.body.data.metrics.totalUnits).toBe(10);
    expect(whDetail.body.data.metrics.totalValue).toBe(200);

    // Verify Supplier Detail metrics
    const supDetail = await request(app)
      .get(`/api/v1/suppliers/${supId}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(supDetail.status).toBe(200);
    expect(supDetail.body.data.metrics.totalPurchaseOrders).toBe(1);
    expect(supDetail.body.data.metrics.totalPurchaseValue).toBe(200);
    expect(supDetail.body.data.suppliedProducts.length).toBe(1);

    // Search & pagination
    const searchWh = await request(app)
      .get('/api/v1/warehouses?search=Austin&page=1&limit=5')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(searchWh.status).toBe(200);
    expect(searchWh.body.data.length).toBe(1);

    // Safe archival
    const archWh = await request(app)
      .delete(`/api/v1/warehouses/${whId}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(archWh.status).toBe(200);
    expect(archWh.body.data.isArchived).toBe(true);

    const archSup = await request(app)
      .delete(`/api/v1/suppliers/${supId}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(archSup.status).toBe(200);
    expect(archSup.body.data.isArchived).toBe(true);

    // Audit logs recorded
    const logs = await request(app)
      .get('/api/v1/audit-logs')
      .set('Authorization', `Bearer ${orgAToken}`);
    const actions = logs.body.data.map((l) => l.action);
    expect(actions).toContain('WAREHOUSE_CREATED');
    expect(actions).toContain('WAREHOUSE_ARCHIVED');
    expect(actions).toContain('SUPPLIER_CREATED');
    expect(actions).toContain('SUPPLIER_ARCHIVED');
  });
});
