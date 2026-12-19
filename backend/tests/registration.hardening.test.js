import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { Membership } from '../src/models/Membership.js';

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

describe('Phase 2: Multi-Tenant Registration & Owner Hardening Suite', () => {
  let orgAToken;
  let orgAId;
  let orgBToken;

  it('1-3. Registers a new business, assigns OWNER role, creates active Membership, and sets unique slug', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'Summit Medical Supply',
      businessType: 'Pharmaceuticals & Healthcare',
      name: 'Alice Owner',
      email: 'Alice.Owner@Summit.test',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('OWNER');
    expect(res.body.data.user.email).toBe('alice.owner@summit.test');
    expect(res.body.data.organization.slug).toBe('summit-medical-supply');
    expect(res.body.data.organization.industry).toBe('Pharmaceuticals & Healthcare');

    orgAToken = res.body.data.accessToken;
    orgAId = res.body.data.organization._id;

    const membership = await Membership.findOne({
      userId: res.body.data.user.id || res.body.data.user._id,
      organizationId: orgAId,
    }).lean();
    expect(membership).toBeTruthy();
    expect(membership.role).toBe('OWNER');
    expect(membership.status).toBe('ACTIVE');
  });

  it('4. Rejects duplicate email registration regardless of case', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'Another Biz',
      name: 'Bob',
      email: 'ALICE.OWNER@SUMMIT.TEST',
      password: 'Password123!',
    });
    expect(res.status).toBe(409);
  });

  it('5. Generates unique organization slug when organizationName collides', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'Summit Medical Supply',
      name: 'Bob Second',
      email: 'bob@summit2.test',
      password: 'Password123!',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.organization.slug).toBe('summit-medical-supply-1');
    orgBToken = res.body.data.accessToken;
  });

  it('6. Rejects invalid email format', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'Bad Email Org',
      name: 'Bad Email',
      email: 'not-an-email',
      password: 'Password123!',
    });
    expect(res.status).toBe(400);
  });

  it('7. Rejects weak passwords missing uppercase or number', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'Weak Pass Org',
      name: 'Weak Pass',
      email: 'weak@test.com',
      password: 'weakpassword',
    });
    expect(res.status).toBe(400);
  });

  it('8. Rejects client-supplied ADMIN or SUPER_ADMIN role in registration payload', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'Tamper Role Org',
      name: 'Tamper',
      email: 'tamperrole@test.com',
      password: 'Password123!',
      role: 'ADMIN',
    });
    expect(res.status).toBe(400);
  });

  it('9. Rejects client-supplied organizationId in registration payload', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'Tamper Org',
      name: 'Tamper Org',
      email: 'tamperorg@test.com',
      password: 'Password123!',
      organizationId: orgAId,
    });
    expect(res.status).toBe(400);
  });

  it('10. Prevents cross-tenant access between newly registered organizations', async () => {
    const whA = await request(app)
      .post('/api/v1/warehouses')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ name: 'Summit WH', code: 'SM-1' });
    expect(whA.status).toBe(201);

    const crossRead = await request(app)
      .get(`/api/v1/warehouses/${whA.body.data._id}`)
      .set('Authorization', `Bearer ${orgBToken}`);
    expect(crossRead.status).toBe(404);

    const headerSpoof = await request(app)
      .get('/api/v1/warehouses')
      .set('Authorization', `Bearer ${orgBToken}`)
      .set('x-organization-id', orgAId);
    expect(headerSpoof.status).toBe(403);
  });
});
