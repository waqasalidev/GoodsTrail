import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';

const hasCloudinary = () =>
  Boolean(env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret);

export const getStorageProviderStatus = () => {
  if (hasCloudinary()) {
    return {
      configured: true,
      provider: 'cloudinary',
      persistent: true,
      cloudName: env.cloudinaryCloudName,
      message: 'Cloudinary object storage is configured.',
    };
  }
  return {
    configured: false,
    provider: 'local',
    persistent: false,
    message:
      'Cloudinary credentials not set. Using local filesystem storage (ephemeral on Render/cloud hosts).',
  };
};

const signCloudinaryParams = (params) => {
  const sorted = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return crypto
    .createHash('sha1')
    .update(`${sorted}${env.cloudinaryApiSecret}`)
    .digest('hex');
};

export const saveFileToStorage = async ({
  buffer,
  ext,
  mimeType,
  organizationId,
  entityType = 'general',
  isPrivate = true,
}) => {
  const randomName = `${crypto.randomBytes(16).toString('hex')}${ext}`;
  const safeOrg = String(organizationId).replace(/[^a-zA-Z0-9_-]/g, '');

  if (hasCloudinary()) {
    const timestamp = Math.floor(Date.now() / 1000);
    const isPublicProductImage = entityType === 'product' && isPrivate === false;
    const folder = isPublicProductImage ? `traceflow/${safeOrg}/products` : `traceflow/${safeOrg}`;
    const publicId = randomName.replace(/\.[^.]+$/, '');
    const deliveryType = isPublicProductImage ? 'upload' : 'authenticated';
    const signature = signCloudinaryParams({ folder, public_id: publicId, timestamp, type: deliveryType });

    const form = new FormData();
    form.append('file', new Blob([buffer], { type: mimeType }), randomName);
    form.append('api_key', env.cloudinaryApiKey);
    form.append('timestamp', String(timestamp));
    form.append('folder', folder);
    form.append('public_id', publicId);
    form.append('type', deliveryType);
    form.append('signature', signature);

    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${env.cloudinaryCloudName}/auto/upload`,
      { method: 'POST', body: form }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.public_id) {
      throw new AppError(data?.error?.message || 'Cloud storage upload failed', 502, 'STORAGE_ERROR');
    }

    return {
      provider: 'cloudinary',
      storedFilename: randomName,
      storageKey: data.public_id,
      publicUrl: isPublicProductImage
        ? `https://res.cloudinary.com/${env.cloudinaryCloudName}/image/upload/f_auto,q_auto/${data.public_id}`
        : '',
    };
  }

  const rootDir = path.resolve(env.localUploadDir);
  const orgDir = path.resolve(rootDir, safeOrg);
  if (!orgDir.startsWith(rootDir + path.sep)) {
    throw new AppError('Invalid storage path', 400, 'INVALID_PATH');
  }
  await fs.promises.mkdir(orgDir, { recursive: true });
  const targetPath = path.resolve(orgDir, path.basename(randomName));
  if (!targetPath.startsWith(orgDir + path.sep)) {
    throw new AppError('Invalid storage path', 400, 'INVALID_PATH');
  }
  await fs.promises.writeFile(targetPath, buffer);

  return {
    provider: 'local',
    storedFilename: randomName,
    storageKey: `${safeOrg}/${randomName}`,
  };
};

export const readStoredFileBuffer = async ({ provider, storageKey }) => {
  if (provider === 'cloudinary') {
    if (!hasCloudinary()) {
      throw new AppError('Cloudinary credentials are not configured', 503, 'STORAGE_UNAVAILABLE');
    }
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = signCloudinaryParams({ public_id: storageKey, timestamp, type: 'authenticated' });
    const url = `https://res.cloudinary.com/${env.cloudinaryCloudName}/image/authenticated/s--${signature.slice(0, 8)}--/${storageKey}`;
    const res = await fetch(url);
    if (!res.ok) throw new AppError('File not found in cloud storage', 404, 'FILE_NOT_FOUND');
    const arrBuf = await res.arrayBuffer();
    return Buffer.from(arrBuf);
  }

  const rootDir = path.resolve(env.localUploadDir);
  const fullPath = path.resolve(rootDir, storageKey);
  if (!fullPath.startsWith(rootDir + path.sep)) {
    throw new AppError('Access denied: invalid file path', 403, 'PATH_TRAVERSAL_BLOCKED');
  }
  try {
    return await fs.promises.readFile(fullPath);
  } catch {
    throw new AppError('Stored file not found', 404, 'FILE_NOT_FOUND');
  }
};

export const deleteStoredFile = async ({ provider, storageKey }) => {
  if (provider === 'cloudinary') {
    if (!hasCloudinary()) return;
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = signCloudinaryParams({ public_id: storageKey, timestamp });
    const form = new FormData();
    form.append('public_id', storageKey);
    form.append('api_key', env.cloudinaryApiKey);
    form.append('timestamp', String(timestamp));
    form.append('signature', signature);
    await fetch(`https://api.cloudinary.com/v1_1/${env.cloudinaryCloudName}/image/destroy`, {
      method: 'POST',
      body: form,
    }).catch(() => {});
    return;
  }

  const rootDir = path.resolve(env.localUploadDir);
  const fullPath = path.resolve(rootDir, storageKey);
  if (fullPath.startsWith(rootDir + path.sep)) {
    await fs.promises.unlink(fullPath).catch(() => {});
  }
};
