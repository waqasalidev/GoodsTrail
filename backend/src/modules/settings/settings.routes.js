import { Router } from 'express';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import * as settingsController from './settings.controller.js';
import {
  updateOrgSettingsSchema,
  updatePreferencesSchema,
  testEmailSchema,
} from './settings.validation.js';

const router = Router();
router.use(authenticate);

router.get('/organization', requirePermission(PERMISSIONS.ORG_READ), settingsController.getOrgSettings);
router.patch(
  '/organization',
  requirePermission(PERMISSIONS.ORG_UPDATE),
  validate(updateOrgSettingsSchema),
  settingsController.updateOrgSettings
);

router.get('/preferences', settingsController.getPreferences);
router.patch('/preferences', validate(updatePreferencesSchema), settingsController.updatePreferences);

router.get('/integrations', requirePermission(PERMISSIONS.ORG_READ), settingsController.getIntegrations);
router.post(
  '/integrations/test-email',
  requirePermission(PERMISSIONS.ORG_UPDATE),
  validate(testEmailSchema),
  settingsController.testEmail
);

export default router;
