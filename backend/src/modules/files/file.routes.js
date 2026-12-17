import { Router } from 'express';
import multer from 'multer';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import * as fileController from './file.controller.js';

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.uploadMaxSizeBytes },
});

const handleMulterUpload = (req, res, next) => {
  uploadMiddleware.single('file')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new AppError('File exceeds maximum allowed size', 400, 'FILE_TOO_LARGE'));
      }
      return next(new AppError(err.message, 400, 'UPLOAD_ERROR'));
    }
    if (err) return next(err);
    return next();
  });
};

const router = Router();
router.use(authenticate);

router.get('/', requirePermission(PERMISSIONS.ORG_READ), fileController.list);
router.post('/upload', requirePermission(PERMISSIONS.PRODUCTS_WRITE), handleMulterUpload, fileController.upload);
router.get('/:id/download', requirePermission(PERMISSIONS.ORG_READ), fileController.download);
router.delete('/:id', requirePermission(PERMISSIONS.ORG_UPDATE), fileController.remove);

export default router;
