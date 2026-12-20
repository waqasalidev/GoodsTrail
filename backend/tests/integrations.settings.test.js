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

describe('TraceFlow Integrations, File Uploads & Settings Suite', () => {
  let orgAToken;
  let orgBToken;
  let viewerToken;
  let uploadedFileId;

  it('1. sets up Org A (Owner + Viewer) and Org B (Owner)', async () => {
    const [regA, regB] = await Promise.all([
      request(app).post('/api/v1/auth/register').send({
        organizationName: 'SetOrg A',
        name: 'Owner A',
        email: 'seta@test.com',
        password: 'Password123!',
      }),
      request(app).post('/api/v1/auth/register').send({
        organizationName: 'SetOrg B',
        name: 'Owner B',
        email: 'setb@test.com',
        password: 'Password123!',
      }),
    ]);
    orgAToken = regA.body.data.accessToken;
    orgBToken = regB.body.data.accessToken;

    const viewerRes = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        name: 'Viewer A',
        email: 'viewa@test.com',
        password: 'Password123!',
        role: 'VIEWER',
      });
    expect(viewerRes.status).toBe(201);

    const viewerLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'viewa@test.com',
      password: 'Password123!',
    });
    viewerToken = viewerLogin.body.data.accessToken;
  }, 30000);

  it('2. uploads a valid PDF file with random filename and local provider', async () => {
    const pdfBuf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');
    const res = await request(app)
      .post('/api/v1/files/upload')
      .set('Authorization', `Bearer ${orgAToken}`)
      .field('entityType', 'batch')
      .field('entityId', 'LOT-100')
      .attach('file', pdfBuf, { filename: 'coa-report.pdf', contentType: 'application/pdf' });

    expect(res.status).toBe(201);
    expect(res.body.data.provider).toBe('local');
    expect(res.body.data.isPrivate).toBe(true);
    expect(res.body.data.storedFilename).not.toBe('coa-report.pdf');
    expect(res.body.data.storedFilename.endsWith('.pdf')).toBe(true);
    uploadedFileId = res.body.data._id;
  });

  it('3. rejects unsupported or unsafe file types (SVG, EXE, JS)', async () => {
    const svgRes = await request(app)
      .post('/api/v1/files/upload')
      .set('Authorization', `Bearer ${orgAToken}`)
      .attach('file', Buffer.from('<svg><script>alert(1)</script></svg>'), {
        filename: 'xss.svg',
        contentType: 'image/svg+xml',
      });
    expect(svgRes.status).toBe(400);

    const exeRes = await request(app)
      .post('/api/v1/files/upload')
      .set('Authorization', `Bearer ${orgAToken}`)
      .attach('file', Buffer.from('MZ'), {
        filename: 'malware.exe',
        contentType: 'application/octet-stream',
      });
    expect(exeRes.status).toBe(400);
  });

  it('4. rejects files exceeding maximum size limit', async () => {
    const bigBuf = Buffer.alloc(6 * 1024 * 1024, 'a');
    const res = await request(app)
      .post('/api/v1/files/upload')
      .set('Authorization', `Bearer ${orgAToken}`)
      .attach('file', bigBuf, { filename: 'too-big.pdf', contentType: 'application/pdf' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('FILE_TOO_LARGE');
  });

  it('5. allows authorized tenant download and blocks cross-tenant access & deletion', async () => {
    const dlA = await request(app)
      .get(`/api/v1/files/${uploadedFileId}/download`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(dlA.status).toBe(200);
    expect(dlA.headers['content-type']).toContain('application/pdf');

    const dlB = await request(app)
      .get(`/api/v1/files/${uploadedFileId}/download`)
      .set('Authorization', `Bearer ${orgBToken}`);
    expect(dlB.status).toBe(404);

    const delB = await request(app)
      .delete(`/api/v1/files/${uploadedFileId}`)
      .set('Authorization', `Bearer ${orgBToken}`);
    expect(delB.status).toBe(404);

    const delA = await request(app)
      .delete(`/api/v1/files/${uploadedFileId}`)
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(delA.status).toBe(200);
  });

  it('6. enforces RBAC on organization settings and persists valid updates', async () => {
    const viewerPatch = await request(app)
      .patch('/api/v1/settings/organization')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({ settings: { currency: 'EUR' } });
    expect(viewerPatch.status).toBe(403);

    const ownerPatch = await request(app)
      .patch('/api/v1/settings/organization')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        email: 'ops@setorga.com',
        settings: {
          currency: 'EUR',
          timezone: 'Europe/Berlin',
          dateFormat: 'DD/MM/YYYY',
          expiryAlertDays: 45,
          orderPrefixes: { purchaseOrder: 'PUR-' },
        },
      });
    expect(ownerPatch.status).toBe(200);
    expect(ownerPatch.body.data.settings.currency).toBe('EUR');
    expect(ownerPatch.body.data.settings.timezone).toBe('Europe/Berlin');
    expect(ownerPatch.body.data.settings.orderPrefixes.purchaseOrder).toBe('PUR-');
  });

  it('7. updates personal user preferences without overwriting organization settings', async () => {
    const prefRes = await request(app)
      .patch('/api/v1/settings/preferences')
      .set('Authorization', `Bearer ${viewerToken}`)
      .send({
        timezone: 'Asia/Tokyo',
        dateFormat: 'MM/DD/YYYY',
        dashboardDefaultRange: '90d',
        emailNotifications: { lowStock: false, recalls: true },
      });
    expect(prefRes.status).toBe(200);
    expect(prefRes.body.data.timezone).toBe('Asia/Tokyo');
    expect(prefRes.body.data.emailNotifications.lowStock).toBe(false);

    // Organization settings remain Europe/Berlin & EUR
    const orgRes = await request(app)
      .get('/api/v1/settings/organization')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(orgRes.body.data.settings.timezone).toBe('Europe/Berlin');
    expect(orgRes.body.data.settings.currency).toBe('EUR');
  });

  it('8. returns honest integration status without exposing secrets and handles missing email credentials gracefully', async () => {
    const intRes = await request(app)
      .get('/api/v1/settings/integrations')
      .set('Authorization', `Bearer ${orgAToken}`);
    expect(intRes.status).toBe(200);
    expect(intRes.body.data.email.configured).toBe(false);
    expect(intRes.body.data.email.provider).toBe('none');
    expect(intRes.body.data.storage.provider).toBe('local');
    expect(JSON.stringify(intRes.body.data)).not.toContain('jwt');

    const testEmailRes = await request(app)
      .post('/api/v1/settings/integrations/test-email')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ to: 'test@example.com' });
    expect(testEmailRes.status).toBe(200);
    expect(testEmailRes.body.data.delivered).toBe(false);
    expect(testEmailRes.body.data.fallback).toBe(true);
  });

  it('9. supports public-safe product image upload, replacement, removal, tenant isolation, and blocks private/invalid files', async () => {
    const pngBuf = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
      'hex'
    );

    // Unauthorized (Viewer) cannot upload
    const viewerUpload = await request(app)
      .post('/api/v1/files/upload')
      .set('Authorization', `Bearer ${viewerToken}`)
      .field('entityType', 'product')
      .field('isPrivate', 'false')
      .attach('file', pngBuf, { filename: 'item.png', contentType: 'image/png' });
    expect(viewerUpload.status).toBe(403);

    // Reject PDF for public product image
    const pdfProduct = await request(app)
      .post('/api/v1/files/upload')
      .set('Authorization', `Bearer ${orgAToken}`)
      .field('entityType', 'product')
      .field('isPrivate', 'false')
      .attach('file', Buffer.from('%PDF-1.4\n%%EOF'), { filename: 'doc.pdf', contentType: 'application/pdf' });
    expect(pdfProduct.status).toBe(400);

    // Valid PNG product image upload
    const img1 = await request(app)
      .post('/api/v1/files/upload')
      .set('Authorization', `Bearer ${orgAToken}`)
      .field('entityType', 'product')
      .field('isPrivate', 'false')
      .attach('file', pngBuf, { filename: 'reagent.png', contentType: 'image/png' });
    expect(img1.status).toBe(201);
    expect(img1.body.data.isPrivate).toBe(false);
    expect(img1.body.data.publicUrl).toBe(`/api/v1/public/store/images/${img1.body.data._id}`);

    // Public image delivery works without auth
    const pubImg = await request(app).get(img1.body.data.publicUrl);
    expect(pubImg.status).toBe(200);
    expect(pubImg.headers['content-type']).toContain('image/png');

    // Private file cannot be accessed via public image endpoint
    const privAttempt = await request(app).get(`/api/v1/public/store/images/${uploadedFileId}`);
    expect(privAttempt.status).toBe(404);

    // Create product with image
    const prodRes = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        name: 'Imaged Reagent',
        sku: 'IMG-001',
        sellingPrice: 45,
        imageUrl: img1.body.data.publicUrl,
        imageFileId: img1.body.data._id,
      });
    expect(prodRes.status).toBe(201);
    const prodId = prodRes.body.data._id;

    // Cross-tenant imageFileId attachment blocked for Org B
    const crossAttach = await request(app)
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${orgBToken}`)
      .send({
        name: 'Stolen Image Prod',
        sku: 'IMG-B1',
        imageUrl: img1.body.data.publicUrl,
        imageFileId: img1.body.data._id,
      });
    expect(crossAttach.status).toBe(404);

    // Replace product image
    const img2 = await request(app)
      .post('/api/v1/files/upload')
      .set('Authorization', `Bearer ${orgAToken}`)
      .field('entityType', 'product')
      .field('isPrivate', 'false')
      .attach('file', pngBuf, { filename: 'reagent-v2.png', contentType: 'image/png' });
    expect(img2.status).toBe(201);

    const replaced = await request(app)
      .patch(`/api/v1/products/${prodId}`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({
        imageUrl: img2.body.data.publicUrl,
        imageFileId: img2.body.data._id,
      });
    expect(replaced.status).toBe(200);
    expect(replaced.body.data.imageUrl).toBe(img2.body.data.publicUrl);

    // Remove product image
    const removed = await request(app)
      .patch(`/api/v1/products/${prodId}`)
      .set('Authorization', `Bearer ${orgAToken}`)
      .send({ imageUrl: '', imageFileId: null });
    expect(removed.status).toBe(200);
    expect(removed.body.data.imageUrl).toBe('');
  });
});
