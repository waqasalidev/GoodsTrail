import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import * as settingsService from './settings.service.js';

export const getOrgSettings = asyncHandler(async (req, res) => {
  const data = await settingsService.getOrganizationSettings(req.organizationId);
  return sendSuccess(res, { data });
});

export const updateOrgSettings = asyncHandler(async (req, res) => {
  const data = await settingsService.updateOrganizationSettings(
    req.organizationId,
    req.user._id,
    req.body
  );
  return sendSuccess(res, { message: 'Organization settings updated', data });
});

export const getPreferences = asyncHandler(async (req, res) => {
  const data = await settingsService.getUserPreferences(req.user._id);
  return sendSuccess(res, { data });
});

export const updatePreferences = asyncHandler(async (req, res) => {
  const data = await settingsService.updateUserPreferences(req.user._id, req.body);
  return sendSuccess(res, { message: 'User preferences updated', data });
});

export const getIntegrations = asyncHandler(async (_req, res) => {
  const data = settingsService.getIntegrationsStatus();
  return sendSuccess(res, { data });
});

export const testEmail = asyncHandler(async (req, res) => {
  const result = await settingsService.sendIntegrationTestEmail(req.organizationId, req.body.to);
  return sendSuccess(res, {
    message: result.delivered
      ? 'Test email accepted by provider'
      : 'Email provider not configured or failed to deliver',
    data: result,
  });
});
