import path from 'path';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { FileRecord } from './file.model.js';
import { saveFileToStorage, readStoredFileBuffer, deleteStoredFile } from './storage.service.js';

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.pdf', '.csv', '.xlsx']);
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'text/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

const VALID_ENTITY_TYPES = new Set([
  'product',
  'organization',
  'supplier',
  'purchase_order',
  'sales_order',
  'batch',
  'recall',
  'general',
]);

export const validateUploadFile = (file) => {
  if (!file || !file.buffer) {
    throw new AppError('No file provided', 400, 'FILE_REQUIRED');
  }
  if (file.size > env.uploadMaxSizeBytes) {
    throw new AppError(
      `File exceeds maximum size of ${Math.round(env.uploadMaxSizeBytes / (1024 * 1024))}MB`,
      400,
      'FILE_TOO_LARGE'
    );
  }
  const safeName = path.basename(file.originalname || '');
  const ext = path.extname(safeName).toLowerCase();
  if (!ext || !ALLOWED_EXTENSIONS.has(ext) || ext === '.svg') {
    throw new AppError(`Unsupported or unsafe file extension: ${ext || 'none'}`, 400, 'UNSUPPORTED_FILE_TYPE');
  }
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    throw new AppError(`Unsupported MIME type: ${file.mimetype}`, 400, 'UNSUPPORTED_MIME_TYPE');
  }
  return { safeName, ext };
};

const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export const uploadFile = async ({ organizationId, userId, file, entityType = 'general', entityId = '', isPrivate = true }) => {
  const { safeName, ext } = validateUploadFile(file);
  const normalizedEntity = VALID_ENTITY_TYPES.has(entityType) ? entityType : 'general';
  const normalizedPrivate = isPrivate !== false && isPrivate !== 'false';

  if (normalizedEntity === 'product' && !normalizedPrivate) {
    if (!ALLOWED_IMAGE_EXTENSIONS.has(ext) || !ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      throw new AppError(
        'Public product images must be JPG, JPEG, PNG, or WebP',
        400,
        'UNSUPPORTED_IMAGE_TYPE'
      );
    }
  }

  const stored = await saveFileToStorage({
    buffer: file.buffer,
    ext,
    mimeType: file.mimetype,
    organizationId,
    entityType: normalizedEntity,
    isPrivate: normalizedPrivate,
  });

  try {
    const record = await FileRecord.create({
      organizationId,
      uploadedBy: userId,
      entityType: normalizedEntity,
      entityId: String(entityId || '').trim(),
      originalName: safeName,
      storedFilename: stored.storedFilename,
      mimeType: file.mimetype,
      sizeBytes: file.size,
      provider: stored.provider,
      storageKey: stored.storageKey,
      isPrivate: normalizedPrivate,
      publicUrl: stored.publicUrl || '',
    });

    if (!normalizedPrivate && normalizedEntity === 'product' && !record.publicUrl) {
      record.publicUrl = `/api/v1/public/store/images/${record._id}`;
      await record.save();
    }

    return record;
  } catch (err) {
    await deleteStoredFile(stored);
    throw err;
  }
};

export const listFiles = async (organizationId, query = {}) => {
  const filter = { organizationId };
  if (query.entityType && VALID_ENTITY_TYPES.has(query.entityType)) {
    filter.entityType = query.entityType;
  }
  if (query.entityId) {
    filter.entityId = String(query.entityId).trim();
  }
  return FileRecord.find(filter)
    .sort({ createdAt: -1 })
    .limit(100)
    .populate('uploadedBy', 'name email')
    .lean();
};

export const getFileForDownload = async (organizationId, fileId) => {
  const record = await FileRecord.findOne({ _id: fileId, organizationId });
  if (!record) {
    throw new AppError('File not found', 404, 'FILE_NOT_FOUND');
  }
  const buffer = await readStoredFileBuffer({
    provider: record.provider,
    storageKey: record.storageKey,
  });
  return { record, buffer };
};

export const removeFile = async (organizationId, fileId) => {
  const record = await FileRecord.findOne({ _id: fileId, organizationId });
  if (!record) {
    throw new AppError('File not found', 404, 'FILE_NOT_FOUND');
  }
  await deleteStoredFile({ provider: record.provider, storageKey: record.storageKey });
  await record.deleteOne();
  return { deletedId: fileId };
};
