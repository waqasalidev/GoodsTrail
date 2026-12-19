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

describe('Phase 7: Security Remediation Regression Suite (SEC-02, SEC-03, SEC-04)', () => {
  let ownerToken;
  let empToken;
  let viewerToken;
  let orgBToken;
  let orgAId;

  it('sets up Org A (Owner, Employee, Viewer) and Org B with supplier, customer, and warehouse', async () => {
    const [regA, regB] = await Promise.all([
      request(app).post('/api/v1/auth/register').send({
        organizationName: 'RemSec Org A',
        name: 'Owner A',
        email: 'remowner@test.com',
        password: 'Password123!',
      }),
      request(app).post('/api/v1/auth/register').send({
        organizationName: 'RemSec Org B',
        name: 'Owner B',
        email: 'remownerb@test.com',
        password: 'Password123!',
      }),
    ]);

    // SEC-03: No refreshToken in JSON body
    expect(regA.body.data.refreshToken).toBeUndefined();
    expect(regA.headers['set-cookie']?.some((c) => c.includes('HttpOnly') && c.includes('Path=/api/v1/auth'))).toBe(true);

    ownerToken = regA.body.data.accessToken;
    orgAId = regA.body.data.organization._id;
    orgBToken = regB.body.data.accessToken;

    await Promise.all([
      request(app).post('/api/v1/users').set('Authorization', `Bearer ${ownerToken}`).send({
        name: 'Emp User',
        email: 'rememp@test.com',
        password: 'Password123!',
        role: 'EMPLOYEE',
      }),
      request(app).post('/api/v1/users').set('Authorization', `Bearer ${ownerToken}`).send({
        name: 'Viewer User',
        email: 'remview@test.com',
        password: 'Password123!',
        role: 'VIEWER',
      }),
      request(app).post('/api/v1/suppliers').set('Authorization', `Bearer ${ownerToken}`).send({ name: 'Alpha Supplier' }),
      request(app).post('/api/v1/customers').set('Authorization', `Bearer ${ownerToken}`).send({ name: 'Alpha Customer', email: 'cust@alpha.test' }),
      request(app).post('/api/v1/warehouses').set('Authorization', `Bearer ${ownerToken}`).send({ name: 'Alpha Depot', code: 'REM-W1' }),
    ]);

    const [empL, viewL] = await Promise.all([
      request(app).post('/api/v1/auth/login').send({ email: 'rememp@test.com', password: 'Password123!' }),
      request(app).post('/api/v1/auth/login').send({ email: 'remview@test.com', password: 'Password123!' }),
    ]);
    expect(empL.body.data.refreshToken).toBeUndefined();
    empToken = empL.body.data.accessToken;
    viewerToken = viewL.body.data.accessToken;
  }, 30000);

  it('SEC-02: blocks EMPLOYEE from /suppliers and /customers while preserving VIEWER/OWNER access and tenant isolation', async () => {
    const [empSup, empCust, viewSup, viewCust, ownerSup, crossSup] = await Promise.all([
      request(app).get('/api/v1/suppliers').set('Authorization', `Bearer ${empToken}`),
      request(app).get('/api/v1/customers').set('Authorization', `Bearer ${empToken}`),
      request(app).get('/api/v1/suppliers').set('Authorization', `Bearer ${viewerToken}`),
      request(app).get('/api/v1/customers').set('Authorization', `Bearer ${viewerToken}`),
      request(app).get('/api/v1/suppliers').set('Authorization', `Bearer ${ownerToken}`),
      request(app).get('/api/v1/suppliers').set('Authorization', `Bearer ${orgBToken}`).set('x-organization-id', orgAId),
    ]);

    expect(empSup.status).toBe(403);
    expect(empCust.status).toBe(403);
    expect(viewSup.status).toBe(200);
    expect(viewCust.status).toBe(200);
    expect(ownerSup.status).toBe(200);
    expect(crossSup.status).toBe(403);
  });

  it('SEC-04: escapes regex metacharacters safely in suppliers, customers, and warehouses search', async () => {
    const badPattern = encodeURIComponent('[invalid(.*?+');
    const [sBad, cBad, wBad, sOk, cOk, wOk] = await Promise.all([
      request(app).get(`/api/v1/suppliers?search=${badPattern}`).set('Authorization', `Bearer ${ownerToken}`),
      request(app).get(`/api/v1/customers?search=${badPattern}`).set('Authorization', `Bearer ${ownerToken}`),
      request(app).get(`/api/v1/warehouses?search=${badPattern}`).set('Authorization', `Bearer ${ownerToken}`),
      request(app).get('/api/v1/suppliers?search=Alpha').set('Authorization', `Bearer ${ownerToken}`),
      request(app).get('/api/v1/customers?search=Alpha').set('Authorization', `Bearer ${ownerToken}`),
      request(app).get('/api/v1/warehouses?search=Alpha').set('Authorization', `Bearer ${ownerToken}`),
    ]);

    expect(sBad.status).toBe(200);
    expect(sBad.body.data.length).toBe(0);
    expect(cBad.status).toBe(200);
    expect(cBad.body.data.length).toBe(0);
    expect(wBad.status).toBe(200);
    expect(wBad.body.data.length).toBe(0);

    expect(sOk.body.data.length).toBe(1);
    expect(cOk.body.data.length).toBe(1);
    expect(wOk.body.data.length).toBe(1);
  });
});
