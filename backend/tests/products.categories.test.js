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

describe('TraceFlow Product & Category Management Suite', () => {
  let orgAToken;
  let orgBToken;
  let viewerToken;
  let catParentId;
  let catChildId;
  let orgBCatId;
  let prod1Id;

  it('sets up organizations, categories, and viewer user', async () => {
    const regA = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'CatOrg A',
      name: 'Owner A',
      email: 'cata@test.com',
      password: 'Password123!',
    });
    orgAToken = regA.body.data.accessToken;

    const regB = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'CatOrg B',
      name: 'Owner B',
      email: 'catb@test.com',
      password: 'Password123!',
    });
    orgBToken = regB.body.data.accessToken;

    await request(app).post('/api/v1/users').set('Authorization', `Bearer ${orgAToken}`).send({
      name: 'Cat Viewer',
      email: 'catviewer@test.com',
      password: 'Password123!',
      role: 'VIEWER',
    });
    const vLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'catviewer@test.com',
      password: 'Password123!',
    });
    viewerToken = vLogin.body.data.accessToken;

    // Create parent & child categories in Org A, and one in Org B
    const c1 = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ name: 'Medical', description: 'Medical supplies' });
    expect(c1.status).toBe(201);
    catParentId = c1.body.data._id;

    const c2 = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ name: 'Antibiotics', parentId: catParentId });
    expect(c2.status).toBe(201);
    catChildId = c2.body.data._id;

    const cb = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${orgBToken}`)
      .send({ name: 'OrgB Cat' });
    orgBCatId = cb.body.data._id;
  }, 30000);

  it('10. Prevents duplicate category names, circular hierarchy, and unsafe deletion', async () => {
    const dup = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ name: 'Medical' });
    expect(dup.status).toBe(409);

    // Circular hierarchy: setting parent of catParentId to catChildId
    const circular = await request(app)
      .patch(`/api/v1/categories/${catParentId}`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ parentId: catChildId });
    expect(circular.status).toBe(400);
    expect(circular.body.code).toBe('CIRCULAR_CATEGORY');

    // Cannot delete parent while child exists
    const delParent = await request(app)
      .delete(`/api/v1/categories/${catParentId}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(delParent.status).toBe(409);
  });

  it('1-4. Creates products, rejects duplicate SKU, duplicate barcode, and cross-tenant categoryId', async () => {
    const p1 = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        name: 'Amoxicillin 500mg',
        sku: 'AMX-500',
        barcode: '8901234567890',
        brand: 'BioMed',
        categoryId: catChildId,
        unitCost: 10,
        sellingPrice: 22,
        reorderLevel: 15,
      });
    expect(p1.status).toBe(201);
    prod1Id = p1.body.data._id;

    // Duplicate SKU
    const dupSku = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ name: 'Other', sku: 'AMX-500' });
    expect(dupSku.status).toBe(409);

    // Duplicate barcode
    const dupBar = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ name: 'Other 2', sku: 'AMX-999', barcode: '8901234567890' });
    expect(dupBar.status).toBe(409);

    // Cross-tenant categoryId rejected
    const crossCat = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ name: 'Cross Cat', sku: 'CRS-1', categoryId: orgBCatId });
    expect(crossCat.status).toBe(404);

    // Category in use cannot be deleted without reassignTo
    const delUsedCat = await request(app)
      .delete(`/api/v1/categories/${catChildId}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(delUsedCat.status).toBe(409);
    expect(delUsedCat.body.code).toBe('CATEGORY_IN_USE');
  });

  it('5-9. Enforces RBAC, cross-tenant denial, search/filter/pagination, and safe archival with audit log', async () => {
    // Viewer cannot create or update
    const vCreate = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ name: 'Blocked' });
    expect(vCreate.status).toBe(403);

    // Org B cannot read Org A's product
    const crossRead = await request(app)
      .get(`/api/v1/products/${prod1Id}`)
      .set('Authorization', `Bearer ${orgBToken}`);
    expect(crossRead.status).toBe(404);

    // Add 2 more products without barcode (multiple empty barcodes allowed!)
    await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ name: 'Ibuprofen 200mg', sku: 'IBU-200', brand: 'PainAway', sellingPrice: 12 });
    await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ name: 'Paracetamol 500mg', sku: 'PAR-500', brand: 'BioMed', sellingPrice: 8 });

    // Search by barcode
    const searchBarcode = await request(app)
      .get('/api/v1/products?search=8901234567890')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(searchBarcode.status).toBe(200);
    expect(searchBarcode.body.data.length).toBe(1);
    expect(searchBarcode.body.data[0].sku).toBe('AMX-500');

    // Pagination (limit=2) and stock summary fields
    const page1 = await request(app)
      .get('/api/v1/products?page=1&limit=2&sortBy=sellingPrice&sortOrder=asc')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(page1.status).toBe(200);
    expect(page1.body.data.length).toBe(2);
    expect(page1.body.meta.total).toBe(3);
    expect(page1.body.meta.totalPages).toBe(2);
    expect(page1.body.data[0].availableQty).toBe(0);
    expect(page1.body.data[0].stockStatus).toBe('OUT_OF_STOCK');

    // Stock status filter & stock sort
    const outOfStockRes = await request(app)
      .get('/api/v1/products?stockStatus=OUT_OF_STOCK&sortBy=stock&sortOrder=desc')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(outOfStockRes.status).toBe(200);
    expect(outOfStockRes.body.data.length).toBe(3);

    // Safe archival
    const arch = await request(app)
      .delete(`/api/v1/products/${prod1Id}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(arch.status).toBe(200);
    expect(arch.body.data.isArchived).toBe(true);
    expect(arch.body.data.status).toBe('ARCHIVED');

    // Audit log recorded
    const logs = await request(app)
      .get('/api/v1/audit-logs?entityType=Product')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(logs.status).toBe(200);
    expect(logs.body.data.some((l) => l.action === 'PRODUCT_ARCHIVED')).toBe(true);
  });
});
