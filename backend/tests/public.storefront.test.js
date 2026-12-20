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

describe('Phase 5: Owner Publishing Controls & Public Storefront Security Suite', () => {
  let orgAToken;
  let orgBToken;
  let empAToken;
  let mgrAToken;
  let slugA;
  let slugB;
  let whAId;
  let pubProdId;
  let unpubProdId;
  let inactiveProdId;
  let archivedProdId;
  let orgBPubProdId;

  it('sets up Org A (Owner, Manager, Employee), Org B, warehouses, stock, and products', async () => {
    const [regA, regB] = await Promise.all([
      request(app).post('/api/v1/auth/register').send({
        organizationName: 'Storefront Alpha',
        name: 'Owner A',
        email: 'sfa@test.com',
        password: 'Password123!',
      }),
      request(app).post('/api/v1/auth/register').send({
        organizationName: 'Storefront Beta',
        name: 'Owner B',
        email: 'sfb@test.com',
        password: 'Password123!',
      }),
    ]);
    orgAToken = regA.body.data.accessToken;
    slugA = regA.body.data.organization.slug;
    orgBToken = regB.body.data.accessToken;
    slugB = regB.body.data.organization.slug;

    await Promise.all([
      request(app).post('/api/v1/users').set('Authorization', `Bearer ${orgAToken}`).send({
        name: 'Emp A',
        email: 'sfemp@test.com',
        password: 'Password123!',
        role: 'EMPLOYEE',
      }),
      request(app).post('/api/v1/users').set('Authorization', `Bearer ${orgAToken}`).send({
        name: 'Mgr A',
        email: 'sfmgr@test.com',
        password: 'Password123!',
        role: 'MANAGER',
      }),
    ]);

    const [empL, mgrL, whA, whB] = await Promise.all([
      request(app).post('/api/v1/auth/login').send({ email: 'sfemp@test.com', password: 'Password123!' }),
      request(app).post('/api/v1/auth/login').send({ email: 'sfmgr@test.com', password: 'Password123!' }),
      request(app).post('/api/v1/warehouses').set('Authorization', `Bearer ${orgAToken}`).send({ name: 'SF WH', code: 'SF-W1' }),
      request(app).post('/api/v1/warehouses').set('Authorization', `Bearer ${orgBToken}`).send({ name: 'SFB WH', code: 'SFB-W1' }),
    ]);
    empAToken = empL.body.data.accessToken;
    mgrAToken = mgrL.body.data.accessToken;
    whAId = whA.body.data._id;

    const [p1, p2, p3, p4, pb] = await Promise.all([
      request(app).post('/api/v1/products').set('Authorization', `Bearer ${orgAToken}`).send({
        name: 'Public Sterile Mask',
        sku: 'SF-PUB-1',
        unitCost: 12.34,
        sellingPrice: 29.99,
        minStockLevel: 5,
        isPublished: true,
      }),
      request(app).post('/api/v1/products').set('Authorization', `Bearer ${orgAToken}`).send({
        name: 'Private Internal Kit',
        sku: 'SF-UNPUB-1',
        unitCost: 50,
        sellingPrice: 100,
        isPublished: false,
      }),
      request(app).post('/api/v1/products').set('Authorization', `Bearer ${orgAToken}`).send({
        name: 'Inactive Item',
        sku: 'SF-INACT-1',
        status: 'INACTIVE',
        isPublished: true,
      }),
      request(app).post('/api/v1/products').set('Authorization', `Bearer ${orgAToken}`).send({
        name: 'Archived Item',
        sku: 'SF-ARCH-1',
        isPublished: true,
      }),
      request(app).post('/api/v1/products').set('Authorization', `Bearer ${orgBToken}`).send({
        name: 'Beta Secret Product',
        sku: 'SFB-1',
        sellingPrice: 45,
        isPublished: true,
      }),
    ]);
    pubProdId = p1.body.data._id;
    unpubProdId = p2.body.data._id;
    inactiveProdId = p3.body.data._id;
    archivedProdId = p4.body.data._id;
    orgBPubProdId = pb.body.data._id;

    await request(app).delete(`/api/v1/products/${archivedProdId}`).set('Authorization', `Bearer ${orgAToken}`);
    await request(app).post('/api/v1/inventory/receive').set('Authorization', `Bearer ${orgAToken}`).send({
      productId: pubProdId,
      warehouseId: whAId,
      quantity: 25,
    });
    await request(app).patch('/api/v1/settings/organization').set('Authorization', `Bearer ${orgBToken}`).send({
      storefront: { enabled: true, headline: 'Beta Store' },
    });
  }, 30000);

  it('returns 403 when storefront is disabled and 404 for unknown slug', async () => {
    const disabled = await request(app).get(`/api/v1/public/store/${slugA}`);
    expect(disabled.status).toBe(403);
    expect(disabled.body.code).toBe('STOREFRONT_DISABLED');

    const notFound = await request(app).get('/api/v1/public/store/non-existent-slug-999');
    expect(notFound.status).toBe(404);
    expect(notFound.body.code).toBe('STORE_NOT_FOUND');
  });

  it('enforces RBAC on storefront settings and product publishing', async () => {
    const empSf = await request(app)
      .patch('/api/v1/settings/organization')
      .set('Authorization', `Bearer ${empAToken}`)
      .send({ storefront: { enabled: true } });
    expect(empSf.status).toBe(403);

    const mgrPub = await request(app)
      .patch(`/api/v1/products/${unpubProdId}/publish`)
      .set('Authorization', `Bearer ${mgrAToken}`)
      .send({ isPublished: true });
    expect(mgrPub.status).toBe(403);

    // Owner enables storefront with showExactQuantity: false
    const ownerSf = await request(app)
      .patch('/api/v1/settings/organization')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        storefront: {
          enabled: true,
          headline: 'Alpha Medical Catalog',
          description: 'Verified wholesale catalog',
          showExactQuantity: false,
        },
      });
    expect(ownerSf.status).toBe(200);
  });

  it('returns only published active products, hides unitCost/suppliers/movements, and respects showExactQuantity', async () => {
    const res = await request(app).get(`/api/v1/public/store/${slugA}`);
    expect(res.status).toBe(200);

    const bodyText = JSON.stringify(res.body);
    expect(bodyText).not.toContain('unitCost');
    expect(bodyText).not.toContain('12.34');
    expect(bodyText).not.toContain('supplier');
    expect(bodyText).not.toContain('SF-W1');
    expect(bodyText).not.toContain('Private Internal Kit');
    expect(bodyText).not.toContain('Inactive Item');
    expect(bodyText).not.toContain('Archived Item');
    expect(bodyText).not.toContain('Beta Secret Product');

    const prods = res.body.data.products;
    expect(prods.length).toBe(1);
    expect(prods[0].name).toBe('Public Sterile Mask');
    expect(prods[0].availabilityStatus).toBe('IN_STOCK');
    expect(prods[0].availableQty).toBeUndefined();

    // Enable showExactQuantity -> availableQty appears
    await request(app)
      .patch('/api/v1/settings/organization')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ storefront: { showExactQuantity: true } });

    const exactRes = await request(app).get(`/api/v1/public/store/${slugA}`);
    expect(exactRes.body.data.products[0].availableQty).toBe(25);
  });

  it('blocks cross-tenant product lookup, unpublished product detail, and handles regex search safely', async () => {
    const [cross, unpub, badRegex] = await Promise.all([
      request(app).get(`/api/v1/public/store/${slugA}/products/${orgBPubProdId}`),
      request(app).get(`/api/v1/public/store/${slugA}/products/${unpubProdId}`),
      request(app).get(`/api/v1/public/store/${slugA}?search=[invalid(regex.*`),
    ]);
    expect(cross.status).toBe(404);
    expect(unpub.status).toBe(404);
    expect(badRegex.status).toBe(200);
    expect(badRegex.body.data.products.length).toBe(0);
  });

  it('supports SKU search, price range, stockStatus filter, sorting, pagination, and safe product detail DTO', async () => {
    const [skuRes, priceHit, priceMiss, stockHit, stockMiss, sortedRes, detailRes] = await Promise.all([
      request(app).get(`/api/v1/public/store/${slugA}?search=SF-PUB-1`),
      request(app).get(`/api/v1/public/store/${slugA}?minPrice=20&maxPrice=40`),
      request(app).get(`/api/v1/public/store/${slugA}?minPrice=50`),
      request(app).get(`/api/v1/public/store/${slugA}?stockStatus=IN_STOCK`),
      request(app).get(`/api/v1/public/store/${slugA}?stockStatus=OUT_OF_STOCK`),
      request(app).get(`/api/v1/public/store/${slugA}?sortBy=sellingPrice&sortOrder=desc&page=1&limit=1`),
      request(app).get(`/api/v1/public/store/${slugA}/products/${pubProdId}`),
    ]);

    expect(skuRes.status).toBe(200);
    expect(skuRes.body.data.products.length).toBe(1);
    expect(skuRes.body.data.products[0].sku).toBe('SF-PUB-1');

    expect(priceHit.status).toBe(200);
    expect(priceHit.body.data.products.length).toBe(1);
    expect(priceMiss.status).toBe(200);
    expect(priceMiss.body.data.products.length).toBe(0);

    expect(stockHit.status).toBe(200);
    expect(stockHit.body.data.products.length).toBe(1);
    expect(stockMiss.status).toBe(200);
    expect(stockMiss.body.data.products.length).toBe(0);

    expect(sortedRes.status).toBe(200);
    expect(sortedRes.body.meta.total).toBe(1);
    expect(Array.isArray(sortedRes.body.data.brands)).toBe(true);

    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.product.sku).toBe('SF-PUB-1');
    expect(Array.isArray(detailRes.body.data.relatedProducts)).toBe(true);
    const detailStr = JSON.stringify(detailRes.body);
    expect(detailStr).not.toContain('unitCost');
    expect(detailStr).not.toContain('12.34');
    expect(detailStr).not.toContain('SF-W1');
  });
});
