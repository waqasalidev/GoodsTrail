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
    const result = await notificationService.listNotifications(
      req.organizationId,
      req.user._id,
      req.query
    );
    return sendSuccess(res, { data: result.items, meta: result.meta });
  })
);

router.get(
  '/unread-count',
  asyncHandler(async (req, res) => {
    const data = await notificationService.getUnreadCount(req.organizationId, req.user._id);
    return sendSuccess(res, { data });
  })
);

router.patch(
  '/read-all',
  asyncHandler(async (req, res) => {
    const result = await notificationService.markAllRead(req.organizationId, req.user._id);
    return sendSuccess(res, { data: result });
  })
);

router.post(
  '/read-all',
  asyncHandler(async (req, res) => {
    const result = await notificationService.markAllRead(req.organizationId, req.user._id);
    return sendSuccess(res, { data: result });
  })
);

router.patch(
  '/:id/read',
  asyncHandler(async (req, res) => {
    const item = await notificationService.markNotificationRead(
      req.organizationId,
      req.user._id,
      req.params.id
    );
    return sendSuccess(res, { data: item });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const result = await notificationService.deleteNotification(
      req.organizationId,
      req.user._id,
      req.params.id
    );
    return sendSuccess(res, { message: 'Notification deleted', data: result });
  })
);

export default router;
