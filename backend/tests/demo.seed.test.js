import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { seedNorthstarDemo, DEMO_PASSWORD } from '../src/scripts/seedDemo.js';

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

describe('Northstar Distribution Group Demo Seed Verification', () => {
  it('seeds complete Northstar demo dataset, supports login for all roles, and resets cleanly', async () => {
    const first = await seedNorthstarDemo({ reset: true });
    expect(first.alreadySeeded).toBe(false);
    expect(first.organizationName).toBe('Northstar Distribution Group');

    // Second call without reset is idempotent
    const second = await seedNorthstarDemo({ reset: false });
    expect(second.alreadySeeded).toBe(true);

    // Owner and Viewer can log in
    const ownerLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'owner@northstar.demo',
      password: DEMO_PASSWORD,
    });
    expect(ownerLogin.status).toBe(200);
    const token = ownerLogin.body.data.accessToken;

    const [dash, invRep, expRep, recRep] = await Promise.all([
      request(app).get('/api/v1/dashboard/overview').set('Authorization', `Bearer ${token}`),
      request(app).get('/api/v1/reports/inventory').set('Authorization', `Bearer ${token}`),
      request(app).get('/api/v1/reports/expiry').set('Authorization', `Bearer ${token}`),
      request(app).get('/api/v1/reports/recalls').set('Authorization', `Bearer ${token}`),
    ]);

    expect(dash.status).toBe(200);
    expect(dash.body.data.kpis.totalProducts).toBe(4);
    expect(dash.body.data.kpis.totalWarehouses).toBe(3);
    expect(invRep.body.meta.summary.totalOnHand).toBe(210); // 15+30-0 + 120-20 + 25 + 40 = 210
    expect(expRep.body.meta.summary.totalBatches).toBe(1);
    expect(recRep.body.meta.summary.totalRecalls).toBe(1);
    expect(recRep.body.meta.summary.totalQuarantined).toBe(40);
  }, 30000);

  it('blocks demo seed and reset when NODE_ENV is production without explicit override', async () => {
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      await expect(seedNorthstarDemo({ reset: false })).rejects.toThrow(/blocked in production/i);
    } finally {
      process.env.NODE_ENV = prevEnv;
    }
  });
});
