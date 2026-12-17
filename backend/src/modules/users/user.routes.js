import { Router } from 'express';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import * as userService from './user.service.js';
import { createUserSchema, updateUserSchema } from './user.validation.js';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  requirePermission(PERMISSIONS.USERS_READ),
  asyncHandler(async (req, res) => {
    const result = await userService.listUsers(req.organizationId, req.query);
    return sendSuccess(res, { data: result.items, meta: result.meta });
  })
);

router.post(
  '/',
  requirePermission(PERMISSIONS.USERS_MANAGE),
  validate(createUserSchema),
  asyncHandler(async (req, res) => {
    const user = await userService.createUser(req.organizationId, req.body, req.user._id);
    return sendSuccess(res, { statusCode: 201, message: 'Employee created', data: user });
  })
);

router.patch(
  '/:id',
  requirePermission(PERMISSIONS.USERS_MANAGE),
  validate(updateUserSchema),
  asyncHandler(async (req, res) => {
    const user = await userService.updateUser(req.organizationId, req.params.id, req.body, req.user._id);
    return sendSuccess(res, { message: 'User updated', data: user });
  })
);

export default router;
