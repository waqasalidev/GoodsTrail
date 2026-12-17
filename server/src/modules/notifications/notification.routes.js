import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import * as notificationService from './notification.service.js';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const result = await notificationService.listNotifications(req.organizationId, req.query);
    return sendSuccess(res, { data: result.items, meta: result.meta });
  })
);

router.patch(
  '/:id/read',
  asyncHandler(async (req, res) => {
    const item = await notificationService.markNotificationRead(req.organizationId, req.params.id);
    return sendSuccess(res, { data: item });
  })
);

router.post(
  '/read-all',
  asyncHandler(async (req, res) => {
    const result = await notificationService.markAllRead(req.organizationId);
    return sendSuccess(res, { data: result });
  })
);

export default router;
