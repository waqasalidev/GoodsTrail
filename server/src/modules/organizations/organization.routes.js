import { Router } from 'express';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import * as orgService from './organization.service.js';
import { updateOrgSchema } from './organization.validation.js';

const router = Router();
router.use(authenticate);

router.get(
  '/current',
  requirePermission(PERMISSIONS.ORG_READ),
  asyncHandler(async (req, res) => {
    const org = await orgService.getOrganization(req.organizationId);
    return sendSuccess(res, { data: org });
  })
);

router.patch(
  '/current',
  requirePermission(PERMISSIONS.ORG_UPDATE),
  validate(updateOrgSchema),
  asyncHandler(async (req, res) => {
    const org = await orgService.updateOrganization(req.organizationId, req.body, req.user._id);
    return sendSuccess(res, { message: 'Organization updated', data: org });
  })
);

export default router;
