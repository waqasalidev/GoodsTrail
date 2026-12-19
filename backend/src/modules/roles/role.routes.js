import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { Role } from './role.model.js';
import { AppError } from '../../utils/AppError.js';

const router = Router();
router.use(authenticate);

const roleSchema = z.object({
  name: z.string().min(2).max(50),
  description: z.string().max(200).optional(),
  permissions: z.array(z.string()),
});

router.get(
  '/',
  requirePermission(PERMISSIONS.USERS_READ),
  asyncHandler(async (req, res) => {
    const roles = await Role.find({ organizationId: req.organizationId }).sort({ name: 1 }).lean();
    return sendSuccess(res, { data: { roles, availablePermissions: Object.values(PERMISSIONS) } });
  })
);

router.post(
  '/',
  requirePermission(PERMISSIONS.ROLES_MANAGE),
  validate(roleSchema),
  asyncHandler(async (req, res) => {
    const role = await Role.create({
      organizationId: req.organizationId,
      name: req.body.name.toUpperCase(),
      description: req.body.description || '',
      permissions: req.body.permissions,
      isSystem: false,
    });
    return sendSuccess(res, { statusCode: 201, message: 'Role created', data: role });
  })
);

router.patch(
  '/:id',
  requirePermission(PERMISSIONS.ROLES_MANAGE),
  validate(roleSchema.partial()),
  asyncHandler(async (req, res) => {
    const role = await Role.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.organizationId },
      { $set: req.body },
      { returnDocument: 'after' }
    ).lean();
    if (!role) throw new AppError('Role not found', 404, 'ROLE_NOT_FOUND');
    return sendSuccess(res, { message: 'Role updated', data: role });
  })
);

export default router;
