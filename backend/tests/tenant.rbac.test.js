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

describe('TraceFlow Multi-Tenant Isolation & RBAC Security Suite', () => {
  let orgAToken;
  let orgAId;
  let orgBToken;
  let orgBId;

  let orgAProductId;
  let orgAWarehouseId;
  let employeeToken;
  let viewerToken;
  let employeeMemberId;
  let ownerMemberId;
  let inviteToken;

  it('sets up Org A (Owner, Employee, Viewer) and Org B (Owner)', async () => {
    const regA = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'Tenant Alpha',
      name: 'Alpha Owner',
      email: 'owner@alpha.test',
      password: 'Password123!',
    });
    expect(regA.status).toBe(201);
    orgAToken = regA.body.data.accessToken;
    orgAId = regA.body.data.organization._id;

    const regB = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'Tenant Beta',
      name: 'Beta Owner',
      email: 'owner@beta.test',
      password: 'Password123!',
    });
    expect(regB.status).toBe(201);
    orgBToken = regB.body.data.accessToken;
    orgBId = regB.body.data.organization._id;

    // Create Org A product & warehouse
    const whRes = await request(app)
      .post('/api/v1/warehouses')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ name: 'Alpha Hub', code: 'ALP-1' });
    orgAWarehouseId = whRes.body.data._id;

    const prodRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ name: 'Alpha Widget', sku: 'ALP-W1' });
    orgAProductId = prodRes.body.data._id;

    // Create Employee & Viewer in Org A
    await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ name: 'Alpha Emp', email: 'emp@alpha.test', password: 'Password123!', role: 'EMPLOYEE' });
    const empLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'emp@alpha.test', password: 'Password123!' });
    employeeToken = empLogin.body.data.accessToken;

    await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ name: 'Alpha Viewer', email: 'viewer@alpha.test', password: 'Password123!', role: 'VIEWER' });
    const viewerLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'viewer@alpha.test', password: 'Password123!' });
    viewerToken = viewerLogin.body.data.accessToken;

    const memRes = await request(app)
      .get(`/api/v1/organizations/${orgAId}/members`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(memRes.status).toBe(200);
    ownerMemberId = memRes.body.data.find((m) => m.role === 'OWNER')._id;
    employeeMemberId = memRes.body.data.find((m) => m.role === 'EMPLOYEE')._id;
  }, 15000);

  it('1-3. Blocks cross-tenant access to organizations, products, and warehouses', async () => {
    const orgCheck = await request(app)
      .get(`/api/v1/organizations/${orgAId}`)
      .set('Authorization', `Bearer ${orgBToken}`);
    expect(orgCheck.status).toBe(403);

    const prodCheck = await request(app)
      .get(`/api/v1/products/${orgAProductId}`)
      .set('Authorization', `Bearer ${orgBToken}`);
    expect(prodCheck.status).toBe(404);

    const whCheck = await request(app)
      .get(`/api/v1/warehouses/${orgAWarehouseId}`)
      .set('Authorization', `Bearer ${orgBToken}`);
    expect(whCheck.status).toBe(404);
  });

  it('4-5. Enforces RBAC for Employee and Viewer roles', async () => {
    // Employee cannot update org settings or manage members
    const empOrgPatch = await request(app)
      .patch(`/api/v1/organizations/${orgAId}`)
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({ name: 'Hacked Name' });
    expect(empOrgPatch.status).toBe(403);

    // Viewer cannot create products
    const viewerProdPost = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ name: 'Viewer Item' });
    expect(viewerProdPost.status).toBe(403);
  });

  it('6. Blocks suspended membership from accessing organization data', async () => {
    const suspendRes = await request(app)
      .patch(`/api/v1/organizations/${orgAId}/members/${employeeMemberId}`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ status: 'SUSPENDED' });
    expect(suspendRes.status).toBe(200);

    const blocked = await request(app)
      .get('/api/v1/products')
      .set('Authorization', `Bearer ${employeeToken}`);
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe('MEMBERSHIP_SUSPENDED');
  });

  it('7-8. Requires valid membership for org switching and rejects cross-tenant references', async () => {
    // Beta owner cannot switch into Alpha
    const badSwitch = await request(app)
      .post(`/api/v1/organizations/${orgAId}/switch`)
      .set('Authorization', `Bearer ${orgBToken}`);
    expect(badSwitch.status).toBe(403);

    // Beta owner cannot receive stock referencing Alpha's product/warehouse
    const crossRef = await request(app)
      .post('/api/v1/inventory/receive')
      .set('Authorization', `Bearer ${orgBToken}`)
      .send({
        productId: orgAProductId,
        warehouseId: orgAWarehouseId,
        quantity: 10,
      });
    expect(crossRef.status).toBe(404);
  });

  it('9. Prevents removing or demoting the last organization owner', async () => {
    const delOwner = await request(app)
      .delete(`/api/v1/organizations/${orgAId}/members/${ownerMemberId}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(delOwner.status).toBe(409);
    expect(delOwner.body.code).toBe('LAST_OWNER_PROTECTED');

    const demoteOwner = await request(app)
      .patch(`/api/v1/organizations/${orgAId}/members/${ownerMemberId}`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ role: 'ADMIN' });
    expect(demoteOwner.status).toBe(409);
    expect(demoteOwner.body.code).toBe('LAST_OWNER_PROTECTED');
  });

  it('10. Invitation acceptance requires matching identity and valid token, enabling org switch', async () => {
    const invRes = await request(app)
      .post(`/api/v1/organizations/${orgAId}/invitations`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ email: 'owner@beta.test', role: 'MANAGER' });
    expect(invRes.status).toBe(201);
    inviteToken = invRes.body.data.invitationToken;
    expect(inviteToken).toBeTruthy();

    // Wrong user cannot accept Beta Owner's invitation
    const wrongAccept = await request(app)
      .post('/api/v1/organizations/invitations/accept')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ token: inviteToken });
    expect(wrongAccept.status).toBe(403);
    expect(wrongAccept.body.code).toBe('INVITATION_EMAIL_MISMATCH');

    // Beta Owner accepts invitation and switches into Alpha
    const okAccept = await request(app)
      .post('/api/v1/organizations/invitations/accept')
      .set('Authorization', `Bearer ${orgBToken}`)
      .send({ token: inviteToken });
    expect(okAccept.status).toBe(200);

    const switchRes = await request(app)
      .post(`/api/v1/organizations/${orgAId}/switch`)
      .set('Authorization', `Bearer ${orgBToken}`);
    expect(switchRes.status).toBe(200);
    expect(switchRes.body.data.user.role).toBe('MANAGER');
    expect(switchRes.body.data.organization._id).toBe(orgAId);
  });
});
