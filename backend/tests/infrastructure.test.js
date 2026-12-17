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

describe('TraceFlow Backend Infrastructure & Middleware', () => {
  it('GET /api/v1/health returns API status, DB connection status, environment, timestamp, and X-Request-Id', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBeTruthy();
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.dbConnected).toBe(true);
    expect(res.body.data.environment).toBe('test');
    expect(res.body.data.timestamp).toBeTruthy();
  });

  it('returns standardized 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/v1/unknown-endpoint');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('ROUTE_NOT_FOUND');
    expect(Array.isArray(res.body.errors)).toBe(true);
  });

  it('returns 501 Not Implemented for unimplemented stub routes', async () => {
    const res = await request(app).get('/api/v1/traceability');
    expect(res.status).toBe(501);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('NOT_IMPLEMENTED');
  });

  it('returns standardized 400 validation error array on invalid input', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.errors.length).toBeGreaterThan(0);
  });
});
