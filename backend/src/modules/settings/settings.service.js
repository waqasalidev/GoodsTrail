import mongoose from 'mongoose';
import { Organization } from '../organizations/organization.model.js';
import { User } from '../users/user.model.js';
import { AuditLog } from '../auditLogs/auditLog.model.js';
import { AppError } from '../../utils/AppError.js';
import { getEmailProviderStatus, renderEmailTemplate, sendEmail } from '../../utils/email.js';
import { getStorageProviderStatus } from '../files/storage.service.js';

export const getOrganizationSettings = async (organizationId) => {
  const org = await Organization.findById(organizationId).lean();
  if (!org) throw new AppError('Organization not found', 404, 'ORG_NOT_FOUND');
  return org;
};

export const updateOrganizationSettings = async (organizationId, userId, payload) => {
  const org = await Organization.findById(organizationId);
  if (!org) throw new AppError('Organization not found', 404, 'ORG_NOT_FOUND');

  if (payload.name !== undefined) org.name = payload.name;
  if (payload.industry !== undefined) org.industry = payload.industry;
  if (payload.logoUrl !== undefined) org.logoUrl = payload.logoUrl;
  if (payload.email !== undefined) org.email = payload.email;
  if (payload.phone !== undefined) org.phone = payload.phone;

  if (payload.address) {
    org.address = { ...(org.address?.toObject?.() || org.address || {}), ...payload.address };
  }

  if (payload.storefront) {
    org.storefront = {
      ...(org.storefront?.toObject?.() || org.storefront || {}),
      ...payload.storefront,
    };
  }

  if (payload.settings) {
    const currentSettings = org.settings?.toObject?.() || org.settings || {};
    org.settings = {
      ...currentSettings,
      ...payload.settings,
      orderPrefixes: {
        ...(currentSettings.orderPrefixes || {}),
        ...(payload.settings.orderPrefixes || {}),
      },
    };
  }

  await org.save();

  await AuditLog.create({
    organizationId,
    actorId: userId,
    action: 'ORGANIZATION_SETTINGS_UPDATED',
    entityType: 'Organization',
    entityId: org._id,
    metadata: { updatedFields: Object.keys(payload) },
  }).catch(() => {});

  return org.toObject();
};

export const getUserPreferences = async (userId) => {
  const user = await User.findById(userId).select('name email preferences').lean();
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  return user.preferences || {};
};

export const updateUserPreferences = async (userId, payload) => {
  const user = await User.findById(userId);
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

  const current = user.preferences?.toObject?.() || user.preferences || {};
  user.preferences = {
    ...current,
    ...payload,
    emailNotifications: {
      ...(current.emailNotifications || {}),
      ...(payload.emailNotifications || {}),
    },
  };
  await user.save();
  return user.preferences;
};

export const getIntegrationsStatus = () => {
  const email = getEmailProviderStatus();
  const storage = getStorageProviderStatus();
  return {
    email: {
      ...email,
      setupEnvVars:
        email.provider === 'resend'
          ? ['RESEND_API_KEY', 'RESEND_FROM']
          : ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'],
    },
    storage: {
      ...storage,
      setupEnvVars: ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'],
    },
    database: {
      connected: mongoose.connection.readyState === 1,
      provider: 'mongodb',
    },
    realtime: {
      provider: 'socket.io',
      configured: true,
    },
  };
};

export const sendIntegrationTestEmail = async (organizationId, to) => {
  const org = await Organization.findById(organizationId).select('name').lean();
  const tpl = renderEmailTemplate('test', { organizationName: org?.name || 'TraceFlow' });
  const result = await sendEmail({ to, ...tpl });
  return result;
};
