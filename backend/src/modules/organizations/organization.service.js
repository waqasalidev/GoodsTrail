import { Organization } from './organization.model.js';
import { AppError } from '../../utils/AppError.js';
import { recordAudit } from '../auditLogs/auditLog.service.js';

export const getOrganization = async (organizationId) => {
  const org = await Organization.findById(organizationId).lean();
  if (!org) throw new AppError('Organization not found', 404, 'ORG_NOT_FOUND');
  return org;
};

export const updateOrganization = async (organizationId, payload, userId) => {
  const update = {};
  if (payload.name !== undefined) update.name = payload.name;
  if (payload.industry !== undefined) update.industry = payload.industry;
  if (payload.email !== undefined) update.email = payload.email;
  if (payload.phone !== undefined) update.phone = payload.phone;
  if (payload.address !== undefined) update.address = payload.address;
  if (payload.settings !== undefined) {
    for (const [k, v] of Object.entries(payload.settings)) {
      update[`settings.${k}`] = v;
    }
  }

  const org = await Organization.findByIdAndUpdate(
    organizationId,
    { $set: update },
    { new: true, runValidators: true }
  ).lean();

  if (!org) throw new AppError('Organization not found', 404, 'ORG_NOT_FOUND');

  await recordAudit({
    organizationId,
    userId,
    action: 'ORG_UPDATED',
    entityType: 'Organization',
    entityId: organizationId,
    metadata: update,
  });

  return org;
};
