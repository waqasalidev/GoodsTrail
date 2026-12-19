import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { User } from '../src/modules/users/user.model.js';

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

describe('TraceFlow Authentication & Security Suite', () => {
  let accessToken;
  let refreshToken;
  let userId;

  it('registers a user securely without returning passwordHash and rejects duplicate email', async () => {
    const mismatch = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'SecCorp',
      name: 'Sec Owner',
      email: 'sec@seccorp.test',
      password: 'Password123!',
      confirmPassword: 'DifferentPassword!',
    });
    expect(mismatch.status).toBe(400);

    const res = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'SecCorp',
      name: 'Sec Owner',
      email: 'SEC@seccorp.test',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.user.email).toBe('sec@seccorp.test');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.headers['set-cookie']?.some((c) => c.includes('HttpOnly'))).toBe(true);
    expect(res.body.data.refreshToken).toBeUndefined();

    accessToken = res.body.data.accessToken;
    refreshToken = res.headers['set-cookie'].find((c) => c.startsWith('refreshToken='));
    userId = res.body.data.user.id;

    // Duplicate email
    const dup = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'SecCorp 2',
      name: 'Other',
      email: 'sec@seccorp.test',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    });
    expect(dup.status).toBe(409);
  });

  it('rejects incorrect password with generic error and logs in with valid credentials', async () => {
    const bad = await request(app).post('/api/v1/auth/login').send({
      email: 'sec@seccorp.test',
      password: 'WrongPassword!',
    });
    expect(bad.status).toBe(401);
    expect(bad.body.message).toBe('Invalid email or password');

    const ok = await request(app).post('/api/v1/auth/login').send({
      email: 'sec@seccorp.test',
      password: 'Password123!',
    });
    expect(ok.status).toBe(200);
    expect(ok.body.data.accessToken).toBeTruthy();
    expect(ok.body.data.refreshToken).toBeUndefined();
    accessToken = ok.body.data.accessToken;
    refreshToken = ok.headers['set-cookie'].find((c) => c.startsWith('refreshToken='));
  });

  it('rejects invalid and expired access tokens on protected endpoints', async () => {
    const invalid = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(invalid.status).toBe(401);

    const expiredToken = jwt.sign(
      { sub: userId, role: 'OWNER' },
      env.jwtAccessSecret,
      { expiresIn: -10 }
    );
    const expired = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expired.status).toBe(401);

    const valid = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(valid.status).toBe(200);
    expect(valid.body.data.user.email).toBe('sec@seccorp.test');
  });

  it('prevents privilege escalation on PATCH /api/v1/auth/me while allowing safe name updates', async () => {
    const escalation = await request(app)
      .patch('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Hacker', role: 'SUPER_ADMIN', isActive: false });
    expect(escalation.status).toBe(400);

    const safeUpdate = await request(app)
      .patch('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Updated Sec Owner' });
    expect(safeUpdate.status).toBe(200);
    expect(safeUpdate.body.data.user.name).toBe('Updated Sec Owner');
    expect(safeUpdate.body.data.user.role).toBe('OWNER');
  });

  it('supports password reset with expiration check and logout-all session revocation', async () => {
    const forgot = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'sec@seccorp.test' });
    expect(forgot.status).toBe(200);
    const resetToken = forgot.body.data.resetToken;
    expect(resetToken).toBeTruthy();

    // Force expire token in DB and verify rejection
    await User.updateOne(
      { _id: userId },
      { $set: { passwordResetExpires: new Date(Date.now() - 1000) } }
    );
    const expiredReset = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: resetToken, password: 'NewPassword123!' });
    expect(expiredReset.status).toBe(400);

    // Logout-all revokes active refresh tokens
    const logoutAll = await request(app)
      .post('/api/v1/auth/logout-all')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(logoutAll.status).toBe(200);

    const refreshAfterLogoutAll = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', refreshToken);
    expect(refreshAfterLogoutAll.status).toBe(401);
  });
});
