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

describe('Phase 3: Organization Onboarding Wizard Suite', () => {
  let ownerToken;
  let orgId;
  let empToken;
  let orgBToken;
  let whId;
  let prodId;

  it('sets up new OWNER org A, employee in org A, and org B', async () => {
    const [regA, regB] = await Promise.all([
      request(app).post('/api/v1/auth/register').send({
        organizationName: 'Onboard Alpha Co',
        businessType: 'Manufacturing & Industrial',
        name: 'Alpha Owner',
        email: 'alpha@onboard.test',
        password: 'Password123!',
      }),
      request(app).post('/api/v1/auth/register').send({
        organizationName: 'Onboard Beta Co',
        name: 'Beta Owner',
        email: 'beta@onboard.test',
        password: 'Password123!',
      }),
    ]);
    expect(regA.status).toBe(201);
    ownerToken = regA.body.data.accessToken;
    orgId = regA.body.data.organization._id;
    orgBToken = regB.body.data.accessToken;

    await request(app).post('/api/v1/users').set('Authorization', `Bearer ${ownerToken}`).send({
      name: 'Emp User',
      email: 'emp@onboard.test',
      password: 'Password123!',
      role: 'EMPLOYEE',
    });
    const empLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'emp@onboard.test',
      password: 'Password123!',
    });
    empToken = empLogin.body.data.accessToken;
  }, 30000);

  it('completes 6-step onboarding flow with persistence, resume, warehouse, product, opening stock & invite', async () => {
    // Initial state
    const init = await request(app)
      .get('/api/v1/organizations/current/onboarding')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(init.status).toBe(200);
    expect(init.body.data.onboarding.currentStep).toBe(1);
    expect(init.body.data.onboarding.isCompleted).toBe(false);

    // Step 1: Business Profile
    const orgPatch = await request(app)
      .patch('/api/v1/organizations/current')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ phone: '+1-555-0100', address: { city: 'Austin', country: 'US' } });
    expect(orgPatch.status).toBe(200);

    const s1 = await request(app)
      .patch('/api/v1/organizations/current/onboarding')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ currentStep: 2, completedStep: 1 });
    expect(s1.status).toBe(200);
    expect(s1.body.data.onboarding.completedSteps).toEqual([1]);

    // Step 2: Warehouse Creation + Duplicate Rejection
    const whRes = await request(app)
      .post('/api/v1/warehouses')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Main Hub', code: 'ONB-1' });
    expect(whRes.status).toBe(201);
    whId = whRes.body.data._id;

    const dupWh = await request(app)
      .post('/api/v1/warehouses')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Dup Hub', code: 'ONB-1' });
    expect(dupWh.status).toBe(409);

    await request(app)
      .patch('/api/v1/organizations/current/onboarding')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ currentStep: 3, completedStep: 2, defaultWarehouseId: whId });

    // Step 3: Product Creation
    const prodRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Starter Valve', unitCost: 15, sellingPrice: 30 });
    expect(prodRes.status).toBe(201);
    prodId = prodRes.body.data._id;

    // Step 4: Opening Stock via inventory/receive (immutable ledger)
    const recRes = await request(app)
      .post('/api/v1/inventory/receive')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ productId: prodId, warehouseId: whId, quantity: 25, unitCost: 15, reason: 'Opening stock' });
    expect(recRes.status).toBe(201);

    const invCheck = await request(app)
      .get(`/api/v1/inventory?productId=${prodId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(invCheck.body.data[0].onHandQty).toBe(25);

    // Step 5: Skip optional step + Invite
    const skipRes = await request(app)
      .patch('/api/v1/organizations/current/onboarding')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ currentStep: 6, skippedStep: 5 });
    expect(skipRes.body.data.onboarding.skippedSteps).toContain(5);

    const invRes = await request(app)
      .post(`/api/v1/organizations/${orgId}/invitations`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ email: 'teammate@onboard.test', role: 'EMPLOYEE' });
    expect(invRes.status).toBe(201);

    // Step 6: Storefront preferences & complete
    const doneRes = await request(app)
      .patch('/api/v1/organizations/current/onboarding')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        currentStep: 6,
        completedStep: 6,
        isCompleted: true,
        storefront: { enabled: false, headline: 'Alpha Wholesale' },
      });
    expect(doneRes.status).toBe(200);
    expect(doneRes.body.data.onboarding.isCompleted).toBe(true);
    expect(doneRes.body.data.storefront.headline).toBe('Alpha Wholesale');

    // Resume check
    const resume = await request(app)
      .get('/api/v1/organizations/current/onboarding')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(resume.body.data.onboarding.isCompleted).toBe(true);
    expect(resume.body.data.organization.settings.defaultWarehouseId).toBe(whId);
  });

  it('blocks non-OWNER employees and cross-tenant access to onboarding', async () => {
    const empGet = await request(app)
      .get('/api/v1/organizations/current/onboarding')
      .set('Authorization', `Bearer ${empToken}`);
    expect(empGet.status).toBe(403);

    const empPatch = await request(app)
      .patch('/api/v1/organizations/current/onboarding')
      .set('Authorization', `Bearer ${empToken}`)
      .send({ isCompleted: true });
    expect(empPatch.status).toBe(403);

    const crossTenant = await request(app)
      .get('/api/v1/organizations/current/onboarding')
      .set('Authorization', `Bearer ${orgBToken}`)
      .set('x-organization-id', orgId);
    expect(crossTenant.status).toBe(403);
  });
});
