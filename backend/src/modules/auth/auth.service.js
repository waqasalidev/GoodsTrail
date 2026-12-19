import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { DEFAULT_ROLE_PERMISSIONS, ROLES } from '../../utils/permissions.js';
import { Organization } from '../organizations/organization.model.js';
import { Role } from '../roles/role.model.js';
import { User } from '../users/user.model.js';
import { Membership } from '../../models/Membership.js';
import { RefreshToken } from './refreshToken.model.js';
import { recordAudit } from '../auditLogs/auditLog.service.js';
import { sendEmail } from '../../utils/email.js';

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const slugify = (text) =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

const signAccessToken = (user) =>
  jwt.sign(
    {
      sub: user._id.toString(),
      org: user.organizationId.toString(),
      role: user.role,
    },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );

const issueTokenPair = async ({ user, familyId = null, ip = null, userAgent = null }) => {
  const accessToken = signAccessToken(user);
  const rawRefresh = crypto.randomBytes(48).toString('hex');
  const tokenHash = hashToken(rawRefresh);
  const family = familyId || crypto.randomUUID();

  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await RefreshToken.create({
    userId: user._id,
    organizationId: user.organizationId,
    tokenHash,
    familyId: family,
    expiresAt,
    ip,
    userAgent,
  });

  return { accessToken, refreshToken: rawRefresh, tokenHash, familyId: family };
};

const seedOrganizationRoles = async (organizationId) => {
  const roleEntries = Object.entries(DEFAULT_ROLE_PERMISSIONS)
    .filter(([name]) => name !== ROLES.SUPER_ADMIN)
    .map(([name, permissions]) => ({
      organizationId,
      name,
      permissions,
      isSystem: true,
      description: `Default ${name.toLowerCase().replace('_', ' ')} role`,
    }));

  const roles = await Role.insertMany(roleEntries);
  return roles.find((r) => r.name === ROLES.OWNER);
};

export const registerOrganizationAndOwner = async (payload, meta = {}) => {
  const normalizedEmail = payload.email.trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
  }

  let baseSlug = slugify(payload.organizationName) || 'org';
  let slug = baseSlug;
  let suffix = 1;
  while (await Organization.exists({ slug })) {
    slug = `${baseSlug}-${suffix++}`;
  }

  const organization = await Organization.create({
    name: payload.organizationName.trim(),
    slug,
    industry: payload.businessType || payload.industry || 'Supply Chain & Logistics',
    email: normalizedEmail,
  });

  const ownerRole = await seedOrganizationRoles(organization._id);
  const passwordHash = await User.hashPassword(payload.password);
  const verificationToken = crypto.randomBytes(32).toString('hex');

  const user = await User.create({
    organizationId: organization._id,
    name: payload.name.trim(),
    email: normalizedEmail,
    passwordHash,
    role: ROLES.OWNER,
    roleId: ownerRole?._id,
    emailVerificationToken: hashToken(verificationToken),
    isEmailVerified: false,
  });

  organization.ownerId = user._id;
  await organization.save();

  await Membership.create({
    organizationId: organization._id,
    userId: user._id,
    role: ROLES.OWNER,
    roleId: ownerRole?._id,
    permissions: ownerRole?.permissions || DEFAULT_ROLE_PERMISSIONS[ROLES.OWNER],
    status: 'ACTIVE',
  });

  await sendEmail({
    to: user.email,
    subject: 'Verify your TraceFlow account',
    text: `Welcome to TraceFlow! Your verification token is: ${verificationToken}`,
    html: `<p>Welcome to <strong>TraceFlow</strong>! Verify your email with token: <code>${verificationToken}</code></p>`,
  });

  const tokens = await issueTokenPair({ user, ...meta });

  await recordAudit({
    organizationId: organization._id,
    userId: user._id,
    action: 'ORG_REGISTERED',
    entityType: 'Organization',
    entityId: organization._id,
    metadata: { organizationName: organization.name, ownerEmail: user.email },
    ip: meta.ip,
    userAgent: meta.userAgent,
  });

  return {
    user: sanitizeUser(user, organization, ownerRole?.permissions || DEFAULT_ROLE_PERMISSIONS[ROLES.OWNER]),
    organization,
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    verificationToken: env.nodeEnv !== 'production' ? verificationToken : undefined,
  };
};

export const loginUser = async ({ email, password }, meta = {}) => {
  const user = await User.findOne({ email: email.toLowerCase() })
    .select('+passwordHash')
    .populate('organizationId');

  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw new AppError('Your account has been deactivated', 403, 'ACCOUNT_INACTIVE');
  }

  if (!user.organizationId || !user.organizationId.isActive) {
    throw new AppError('Organization is inactive', 403, 'ORG_INACTIVE');
  }

  user.lastLoginAt = new Date();
  await user.save();

  let permissions = DEFAULT_ROLE_PERMISSIONS[user.role] || [];
  if (user.roleId) {
    const roleDoc = await Role.findById(user.roleId).lean();
    if (roleDoc) permissions = roleDoc.permissions || [];
  }
  permissions = Array.from(new Set([...permissions, ...(user.customPermissions || [])]));

  const tokens = await issueTokenPair({
    user: { _id: user._id, organizationId: user.organizationId._id, role: user.role },
    ...meta,
  });

  await recordAudit({
    organizationId: user.organizationId._id,
    userId: user._id,
    action: 'USER_LOGIN',
    entityType: 'User',
    entityId: user._id,
    ip: meta.ip,
    userAgent: meta.userAgent,
  });

  return {
    user: sanitizeUser(user, user.organizationId, permissions),
    organization: user.organizationId,
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
  };
};

export const refreshAuthTokens = async (rawRefreshToken, meta = {}) => {
  if (!rawRefreshToken) {
    throw new AppError('Refresh token required', 401, 'REFRESH_TOKEN_MISSING');
  }

  const incomingHash = hashToken(rawRefreshToken);
  const existing = await RefreshToken.findOne({ tokenHash: incomingHash });

  if (!existing) {
    throw new AppError('Invalid refresh token', 401, 'INVALID_REFRESH_TOKEN');
  }

  // Reuse detection: if already revoked, revoke entire family
  if (existing.revokedAt) {
    await RefreshToken.updateMany(
      { familyId: existing.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    throw new AppError('Refresh token reuse detected. Please log in again.', 401, 'TOKEN_REUSE_DETECTED');
  }

  if (existing.expiresAt < new Date()) {
    throw new AppError('Refresh token expired', 401, 'REFRESH_TOKEN_EXPIRED');
  }

  const user = await User.findById(existing.userId).populate('organizationId');
  if (!user || !user.isActive || !user.organizationId?.isActive) {
    throw new AppError('User or organization inactive', 401, 'AUTH_INVALID_USER');
  }

  const newTokens = await issueTokenPair({
    user: { _id: user._id, organizationId: user.organizationId._id, role: user.role },
    familyId: existing.familyId,
    ...meta,
  });

  existing.revokedAt = new Date();
  existing.replacedByTokenHash = newTokens.tokenHash;
  await existing.save();

  let permissions = DEFAULT_ROLE_PERMISSIONS[user.role] || [];
  if (user.roleId) {
    const roleDoc = await Role.findById(user.roleId).lean();
    if (roleDoc) permissions = roleDoc.permissions || [];
  }
  permissions = Array.from(new Set([...permissions, ...(user.customPermissions || [])]));

  return {
    user: sanitizeUser(user, user.organizationId, permissions),
    accessToken: newTokens.accessToken,
    refreshToken: newTokens.refreshToken,
  };
};

export const logoutUser = async (rawRefreshToken) => {
  if (!rawRefreshToken) return;
  const incomingHash = hashToken(rawRefreshToken);
  const existing = await RefreshToken.findOne({ tokenHash: incomingHash });
  if (existing) {
    await RefreshToken.updateMany(
      { familyId: existing.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
  }
};

export const logoutAllSessions = async (userId) => {
  await RefreshToken.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
  return { revokedAll: true };
};

export const updateMyProfile = async (userId, { name }) => {
  const user = await User.findByIdAndUpdate(
    userId,
    { $set: { name } },
    { returnDocument: 'after', runValidators: true }
  ).populate('organizationId', 'name slug settings');

  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    isEmailVerified: user.isEmailVerified,
    organizationId: user.organizationId._id.toString(),
  };
};

export const changeUserPassword = async (userId, { currentPassword, newPassword }) => {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user || !(await user.comparePassword(currentPassword))) {
    throw new AppError('Current password is incorrect', 401, 'INVALID_CREDENTIALS');
  }

  user.passwordHash = await User.hashPassword(newPassword);
  await user.save();

  await RefreshToken.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );

  return { changed: true };
};

export const requestPasswordReset = async (email) => {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    return { sent: true };
  }
  const rawToken = crypto.randomBytes(32).toString('hex');
  user.passwordResetToken = hashToken(rawToken);
  user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);
  await user.save();

  await sendEmail({
    to: user.email,
    subject: 'TraceFlow Password Reset',
    text: `Use this token to reset your password: ${rawToken}`,
    html: `<p>Use this token to reset your password: <code>${rawToken}</code></p>`,
  });

  return {
    sent: true,
    resetToken: env.nodeEnv !== 'production' ? rawToken : undefined,
  };
};

export const resetPasswordWithToken = async ({ token, password }) => {
  const tokenHash = hashToken(token);
  const user = await User.findOne({
    passwordResetToken: tokenHash,
    passwordResetExpires: { $gt: new Date() },
  }).select('+passwordResetToken +passwordResetExpires');

  if (!user) {
    throw new AppError('Invalid or expired password reset token', 400, 'INVALID_RESET_TOKEN');
  }

  user.passwordHash = await User.hashPassword(password);
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  await user.save();

  await RefreshToken.updateMany(
    { userId: user._id, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );

  return { reset: true };
};

export const verifyEmailToken = async (token) => {
  const tokenHash = hashToken(token);
  const user = await User.findOne({ emailVerificationToken: tokenHash }).select('+emailVerificationToken');
  if (!user) {
    throw new AppError('Invalid email verification token', 400, 'INVALID_VERIFICATION_TOKEN');
  }
  user.isEmailVerified = true;
  user.emailVerificationToken = undefined;
  await user.save();
  return { verified: true };
};

const sanitizeUser = (user, organization, permissions) => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  role: user.role,
  permissions,
  isEmailVerified: user.isEmailVerified,
  organizationId: organization._id.toString(),
  organization: {
    id: organization._id.toString(),
    name: organization.name,
    slug: organization.slug,
    settings: organization.settings,
  },
});
