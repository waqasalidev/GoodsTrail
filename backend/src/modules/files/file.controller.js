import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import * as fileService from './file.service.js';

export const upload = asyncHandler(async (req, res) => {
  const record = await fileService.uploadFile({
    organizationId: req.organizationId,
    userId: req.user._id,
    file: req.file,
    entityType: req.body.entityType,
    entityId: req.body.entityId,
    isPrivate: req.body.isPrivate,
  });
  return sendSuccess(res, { statusCode: 201, message: 'File uploaded', data: record });
});

export const list = asyncHandler(async (req, res) => {
  const files = await fileService.listFiles(req.organizationId, req.query);
  return sendSuccess(res, { data: files });
});

export const download = asyncHandler(async (req, res) => {
  const { record, buffer } = await fileService.getFileForDownload(req.organizationId, req.params.id);
  res.setHeader('Content-Type', record.mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(record.originalName)}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.status(200).send(buffer);
});

export const remove = asyncHandler(async (req, res) => {
  const result = await fileService.removeFile(req.organizationId, req.params.id);
  return sendSuccess(res, { message: 'File deleted', data: result });
});
