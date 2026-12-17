import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'http';
import request from 'supertest';
import mongoose from 'mongoose';
import { io as ioClient } from 'socket.io-client';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { initSocketServer } from '../src/sockets/index.js';
import { createNotification } from '../src/modules/notifications/notification.service.js';

let mongod;
let app;
let httpServer;
let ioServer;
let baseUrl;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  app = createApp();
  httpServer = http.createServer(app);
  ioServer = initSocketServer(httpServer);
  await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const addr = httpServer.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
}, 300000);

afterAll(async () => {
  if (ioServer) ioServer.close();
  if (httpServer) await new Promise((resolve) => httpServer.close(resolve));
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

const connectClient = (opts) =>
  new Promise((resolve, reject) => {
    const client = ioClient(baseUrl, {
      transports: ['websocket'],
      reconnection: false,
      ...opts,
    });
    client.on('connect', () => resolve(client));
    client.on('connect_error', (err) => {
      client.close();
      reject(err);
    });
  });

describe('TraceFlow Real-Time Notifications & Socket.IO Suite', () => {
  let orgAToken;
  let orgAId;
  let userAId;
  let empAToken;
  let empAId;
  let orgBToken;
  let orgBId;

  it('sets up Org A (Owner + Employee) and Org B (Owner)', async () => {
    const regA = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'SockOrg A',
      name: 'Sock Owner A',
      email: 'socka@test.com',
      password: 'Password123!',
    });
    orgAToken = regA.body.data.accessToken;
    orgAId = regA.body.data.organization._id;
    userAId = regA.body.data.user.id;

    const empRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ name: 'Emp A', email: 'sockemp@test.com', password: 'Password123!', role: 'EMPLOYEE' });
    empAId = empRes.body.data._id;

    const empLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'sockemp@test.com', password: 'Password123!' });
    empAToken = empLogin.body.data.accessToken;

    const regB = await request(app).post('/api/v1/auth/register').send({
      organizationName: 'SockOrg B',
      name: 'Sock Owner B',
      email: 'sockb@test.com',
      password: 'Password123!',
    });
    orgBToken = regB.body.data.accessToken;
    orgBId = regB.body.data.organization._id;
  });

  it('1-4, 6, 10. Enforces socket auth, room authorization, cross-tenant isolation, real-time delivery, and reconnect', async () => {
    // 2. Invalid/missing token rejected
    await expect(connectClient({ auth: {} })).rejects.toThrow();
    await expect(connectClient({ auth: { token: 'bad.jwt.token' } })).rejects.toThrow();

    // 1. Valid socket connections for Org A and Org B
    const clientA = await connectClient({ auth: { token: orgAToken, organizationId: orgAId } });
    const clientB = await connectClient({ auth: { token: orgBToken, organizationId: orgBId } });

    // 3. Unauthorized room subscription rejected
    const ack = await new Promise((resolve) => {
      clientB.emit('subscribe:organization', orgAId, resolve);
    });
    expect(ack.ok).toBe(false);

    // 4 & 6. Real-time delivery to Org A only (Org B must NOT receive it)
    const receivedA = [];
    const receivedB = [];
    clientA.on('notification:new', (n) => receivedA.push(n));
    clientB.on('notification:new', (n) => receivedB.push(n));

    await createNotification({
      organizationId: orgAId,
      eventType: 'stock.low',
      type: 'LOW_STOCK',
      severity: 'WARNING',
      title: 'Low Stock Alert',
      message: 'Widget below reorder point',
      dedupeKey: 'low-stock-widget-1',
    });

    await new Promise((r) => setTimeout(r, 150));
    expect(receivedA.length).toBe(1);
    expect(receivedA[0].title).toBe('Low Stock Alert');
    expect(receivedB.length).toBe(0);

    // 10. Reconnect cleanly
    clientA.disconnect();
    const reconnectedA = await connectClient({ auth: { token: orgAToken, organizationId: orgAId } });
    expect(reconnectedA.connected).toBe(true);

    reconnectedA.close();
    clientB.close();
  });

  it('5, 7-9, 11. Enforces persistence, deduplication, unread count, mark-read, delete, and private ownership', async () => {
    // 9. Duplicate dedupeKey does not create a second notification
    await createNotification({
      organizationId: orgAId,
      eventType: 'stock.low',
      title: 'Low Stock Alert',
      message: 'Duplicate suppressed',
      dedupeKey: 'low-stock-widget-1',
    });

    // Private notification for Owner A only
    const priv = await createNotification({
      organizationId: orgAId,
      recipientUserId: userAId,
      eventType: 'member.role_changed',
      title: 'Private Owner Alert',
      message: 'Only Owner A should see this',
    });

    // 7. Unread count for Owner A = 2 (1 org-wide + 1 private), Emp A = 1 (org-wide only)
    const [countA, countEmp] = await Promise.all([
      request(app).get('/api/v1/notifications/unread-count').set('Authorization', `Bearer ${orgAToken}`),
      request(app).get('/api/v1/notifications/unread-count').set('Authorization', `Bearer ${empAToken}`),
    ]);
    expect(countA.body.data.unreadCount).toBe(2);
    expect(countEmp.body.data.unreadCount).toBe(1);

    // 11. Emp A cannot read/mark-read or delete Owner A's private notification
    const empMark = await request(app)
      .patch(`/api/v1/notifications/${priv._id}/read`)
      .set('Authorization', `Bearer ${empAToken}`);
    expect(empMark.status).toBe(404);

    const empDel = await request(app)
      .delete(`/api/v1/notifications/${priv._id}`)
      .set('Authorization', `Bearer ${empAToken}`);
    expect(empDel.status).toBe(404);

    // 8. Owner A marks private notification read, then marks all read, then deletes
    const markOne = await request(app)
      .patch(`/api/v1/notifications/${priv._id}/read`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(markOne.status).toBe(200);
    expect(markOne.body.data.isRead).toBe(true);
    expect(markOne.body.data.readAt).toBeTruthy();

    const markAll = await request(app)
      .patch('/api/v1/notifications/read-all')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(markAll.status).toBe(200);

    const afterCount = await request(app)
      .get('/api/v1/notifications/unread-count')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(afterCount.body.data.unreadCount).toBe(0);

    const delOk = await request(app)
      .delete(`/api/v1/notifications/${priv._id}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(delOk.status).toBe(200);
  });
});
