import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { Organization } from './organization.model.js';
import { Role } from '../roles/role.model.js';
import { User } from '../users/user.model.js';
import { Membership } from '../../models/Membership.js';
import { Invitation } from '../../models/Invitation.js';
import { AppError } from '../../utils/AppError.js';
import { DEFAULT_ROLE_PERMISSIONS, ROLES } from '../../utils/permissions.js';
import { recordAudit } from '../auditLogs/auditLog.service.js';
import { sendEmail } from '../../utils/email.js';
import { getCurrencyForCountry } from '../../utils/countryCurrency.js';

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const slugify = (text) =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

const seedRolesForOrg = async (organizationId) => {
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

export const listUserOrganizations = async (userId) => {
  const memberships = await Membership.find({ userId, status: 'ACTIVE' })
    .populate('organizationId')
    .lean();

  return memberships
    .filter((m) => m.organizationId && m.organizationId.isActive)
    .map((m) => ({
      ...m.organizationId,
      membershipRole: m.role,
      membershipId: m._id,
    }));
};

export const createOrganizationForUser = async (userId, payload) => {
  let baseSlug = slugify(payload.name) || 'org';
  let slug = baseSlug;
  let suffix = 1;
  while (await Organization.exists({ slug })) {
    slug = `${baseSlug}-${suffix++}`;
  }

  const countryCurrency = getCurrencyForCountry(payload.address?.country || payload.country);
  const org = await Organization.create({
    name: payload.name,
    slug,
    industry: payload.industry || 'Supply Chain & Logistics',
    email: payload.email || undefined,
    phone: payload.phone || undefined,
    ...(payload.address ? { address: payload.address } : {}),
    ...(countryCurrency ? { settings: { currency: countryCurrency } } : {}),
    ownerId: userId,
  });

  const ownerRole = await seedRolesForOrg(org._id);
  await Membership.create({
    organizationId: org._id,
    userId,
    role: ROLES.OWNER,
    roleId: ownerRole?._id,
    permissions: ownerRole?.permissions || DEFAULT_ROLE_PERMISSIONS[ROLES.OWNER],
    status: 'ACTIVE',
  });

  await recordAudit({
    organizationId: org._id,
    userId,
    action: 'ORG_CREATED',
    entityType: 'Organization',
    entityId: org._id,
    metadata: { name: org.name, slug: org.slug },
  });

  return org;
};

export const getOrganization = async (organizationId, userId = null) => {
  if (userId) {
    const membership = await Membership.findOne({
      organizationId,
      userId,
      status: 'ACTIVE',
    }).lean();
    if (!membership) {
      throw new AppError('Access denied to this organization', 403, 'MEMBERSHIP_REQUIRED');
    }
  }
  const org = await Organization.findById(organizationId).lean();
  if (!org) throw new AppError('Organization not found', 404, 'ORG_NOT_FOUND');
  return org;
};

export const updateOrganization = async (organizationId, payload, userId) => {
  const update = {};
  if (payload.name !== undefined) update.name = payload.name;
  if (payload.industry !== undefined) update.industry = payload.industry;
  if (payload.logoUrl !== undefined) update.logoUrl = payload.logoUrl;
  if (payload.email !== undefined) update.email = payload.email;
  if (payload.phone !== undefined) update.phone = payload.phone;
  if (payload.address !== undefined) update.address = payload.address;
  if (payload.settings !== undefined) {
    for (const [k, v] of Object.entries(payload.settings)) {
      update[`settings.${k}`] = v;
    }
  }
  const mappedCurrency = getCurrencyForCountry(payload.address?.country);
  if (mappedCurrency && (!payload.settings?.currency || payload.settings.currency === 'USD')) {
    update['settings.currency'] = mappedCurrency;
  }

  const org = await Organization.findByIdAndUpdate(
    organizationId,
    { $set: update },
    { returnDocument: 'after', runValidators: true }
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

export const switchUserOrganization = async (userId, targetOrgId) => {
  const [org, membership, user] = await Promise.all([
    Organization.findById(targetOrgId).lean(),
    Membership.findOne({ userId, organizationId: targetOrgId }).lean(),
    User.findById(userId),
  ]);

  if (!org || !org.isActive) {
    throw new AppError('Organization not found or inactive', 404, 'ORG_NOT_FOUND');
  }
  if (!membership || membership.status !== 'ACTIVE') {
    throw new AppError('Active membership required to switch organization', 403, 'MEMBERSHIP_REQUIRED');
  }

  user.organizationId = org._id;
  user.role = membership.role;
  await user.save();

  const permissions = Array.from(
    new Set([
      ...(DEFAULT_ROLE_PERMISSIONS[membership.role] || []),
      ...(membership.permissions || []),
    ])
  );

  const accessToken = jwt.sign(
    {
      sub: user._id.toString(),
      org: org._id.toString(),
      role: membership.role,
    },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );

  return {
    accessToken,
    organization: org,
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: membership.role,
      permissions,
      organizationId: org._id.toString(),
      organization: {
        id: org._id.toString(),
        name: org.name,
        slug: org.slug,
        settings: org.settings,
      },
    },
  };
};

export const listMembers = async (organizationId, actorId) => {
  const actorMembership = await Membership.findOne({
    organizationId,
    userId: actorId,
    status: 'ACTIVE',
  }).lean();
  if (!actorMembership) {
    throw new AppError('Membership required', 403, 'MEMBERSHIP_REQUIRED');
  }

  return Membership.find({ organizationId })
    .populate('userId', 'name email isActive lastLoginAt')
    .sort({ createdAt: 1 })
    .lean();
};

export const updateMember = async (organizationId, memberId, payload, actor) => {
  const target = await Membership.findOne({ _id: memberId, organizationId });
  if (!target) throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');

  // Prevent non-owners from assigning OWNER or modifying an OWNER
  if (actor.role !== ROLES.OWNER) {
    if (payload.role === ROLES.OWNER || target.role === ROLES.OWNER) {
      throw new AppError('Only an organization owner can manage owner roles', 403, 'OWNER_ONLY');
    }
  }

  // Prevent demoting or suspending the last active OWNER
  if (
    target.role === ROLES.OWNER &&
    ((payload.role && payload.role !== ROLES.OWNER) || payload.status === 'SUSPENDED')
  ) {
    const ownerCount = await Membership.countDocuments({
      organizationId,
      role: ROLES.OWNER,
      status: 'ACTIVE',
    });
    if (ownerCount <= 1) {
      throw new AppError('Cannot demote or suspend the last organization owner', 409, 'LAST_OWNER_PROTECTED');
    }
  }

  if (payload.role) {
    target.role = payload.role;
    const roleDoc = await Role.findOne({ organizationId, name: payload.role });
    target.roleId = roleDoc?._id;
    target.permissions = roleDoc?.permissions || DEFAULT_ROLE_PERMISSIONS[payload.role] || [];
  }
  if (payload.status) target.status = payload.status;
  if (payload.permissions) {
    if (actor.role !== ROLES.OWNER) {
      throw new AppError('Only owners can grant custom permissions', 403, 'OWNER_ONLY');
    }
    target.permissions = payload.permissions;
  }

  await target.save();

  await recordAudit({
    organizationId,
    userId: actor._id,
    action: 'MEMBER_UPDATED',
    entityType: 'Membership',
    entityId: target._id,
    metadata: payload,
  });

  return target;
};

export const removeMember = async (organizationId, memberId, actor) => {
  const target = await Membership.findOne({ _id: memberId, organizationId });
  if (!target) throw new AppError('Member not found', 404, 'MEMBER_NOT_FOUND');

  if (target.role === ROLES.OWNER) {
    if (actor.role !== ROLES.OWNER) {
      throw new AppError('Only an owner can remove another owner', 403, 'OWNER_ONLY');
    }
    const ownerCount = await Membership.countDocuments({
      organizationId,
      role: ROLES.OWNER,
      status: 'ACTIVE',
    });
    if (ownerCount <= 1) {
      throw new AppError('Cannot remove the last organization owner', 409, 'LAST_OWNER_PROTECTED');
    }
  }

  await Membership.deleteOne({ _id: target._id, organizationId });

  await recordAudit({
    organizationId,
    userId: actor._id,
    action: 'MEMBER_REMOVED',
    entityType: 'Membership',
    entityId: target._id,
    metadata: { removedUserId: target.userId },
  });

  return { removed: true };
};

export const listInvitations = async (organizationId) => {
  return Invitation.find({ organizationId })
    .populate('invitedBy', 'name email')
    .sort({ createdAt: -1 })
    .lean();
};

export const createInvitation = async (organizationId, { email, role }, actor) => {
  const normalizedEmail = email.toLowerCase().trim();

  const existingUser = await User.findOne({ email: normalizedEmail }).lean();
  if (existingUser) {
    const existingMember = await Membership.findOne({
      organizationId,
      userId: existingUser._id,
      status: 'ACTIVE',
    }).lean();
    if (existingMember) {
      throw new AppError('User is already an active member of this organization', 409, 'ALREADY_MEMBER');
    }
  }

  const existingPending = await Invitation.findOne({
    organizationId,
    email: normalizedEmail,
    status: 'PENDING',
    expiresAt: { $gt: new Date() },
  });
  if (existingPending) {
    throw new AppError('A pending invitation already exists for this email', 409, 'INVITATION_EXISTS');
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const invitation = await Invitation.create({
    organizationId,
    email: normalizedEmail,
    role,
    tokenHash: hashToken(rawToken),
    invitedBy: actor._id,
    status: 'PENDING',
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  await sendEmail({
    to: normalizedEmail,
    subject: 'You are invited to TraceFlow',
    text: `You have been invited to join an organization on TraceFlow as ${role}. Token: ${rawToken}`,
  });

  await recordAudit({
    organizationId,
    userId: actor._id,
    action: 'INVITATION_CREATED',
    entityType: 'Invitation',
    entityId: invitation._id,
    metadata: { email: normalizedEmail, role },
  });

  return {
    invitation,
    invitationToken: env.nodeEnv !== 'production' ? rawToken : undefined,
  };
};

export const revokeInvitation = async (organizationId, invitationId, actorId) => {
  const inv = await Invitation.findOneAndUpdate(
    { _id: invitationId, organizationId, status: 'PENDING' },
    { $set: { status: 'REVOKED' } },
    { returnDocument: 'after' }
  );
  if (!inv) throw new AppError('Pending invitation not found', 404, 'INVITATION_NOT_FOUND');

  await recordAudit({
    organizationId,
    userId: actorId,
    action: 'INVITATION_REVOKED',
    entityType: 'Invitation',
    entityId: inv._id,
  });

  return inv;
};

export const acceptInvitation = async (rawToken, user) => {
  const tokenHash = hashToken(rawToken);
  const inv = await Invitation.findOne({
    tokenHash,
    status: 'PENDING',
    expiresAt: { $gt: new Date() },
  });

  if (!inv) {
    throw new AppError('Invalid or expired invitation token', 400, 'INVALID_INVITATION');
  }

  if (inv.email.toLowerCase() !== user.email.toLowerCase()) {
    throw new AppError('Invitation email does not match your authenticated account', 403, 'INVITATION_EMAIL_MISMATCH');
  }

  const roleDoc = await Role.findOne({ organizationId: inv.organizationId, name: inv.role });

  const membership = await Membership.findOneAndUpdate(
    { organizationId: inv.organizationId, userId: user._id },
    {
      $set: {
        role: inv.role,
        roleId: roleDoc?._id,
        permissions: roleDoc?.permissions || DEFAULT_ROLE_PERMISSIONS[inv.role] || [],
        status: 'ACTIVE',
      },
    },
    { upsert: true, returnDocument: 'after' }
  );

  inv.status = 'ACCEPTED';
  await inv.save();

  await recordAudit({
    organizationId: inv.organizationId,
    userId: user._id,
    action: 'INVITATION_ACCEPTED',
    entityType: 'Membership',
    entityId: membership._id,
    metadata: { role: inv.role },
  });

  return membership;
};


export const getOnboardingState = async (organizationId) => {
  const org = await Organization.findById(organizationId).lean();
  if (!org) throw new AppError('Organization not found', 404, 'ORG_NOT_FOUND');
  return {
    organization: org,
    onboarding: org.onboarding || {
      currentStep: 1,
      completedSteps: [],
      skippedSteps: [],
      isCompleted: false,
    },
    storefront: org.storefront || {
      enabled: false,
      headline: '',
      description: '',
      showExactQuantity: false,
      defaultProductVisibility: false,
    },
  };
};

export const updateOnboardingState = async (organizationId, payload, actorId) => {
  const org = await Organization.findById(organizationId);
  if (!org) throw new AppError('Organization not found', 404, 'ORG_NOT_FOUND');

  const current = org.onboarding?.toObject?.() || org.onboarding || {
    currentStep: 1,
    completedSteps: [],
    skippedSteps: [],
    isCompleted: false,
  };

  const completedSet = new Set(current.completedSteps || []);
  const skippedSet = new Set(current.skippedSteps || []);

  if (payload.completedStep) {
    completedSet.add(payload.completedStep);
    skippedSet.delete(payload.completedStep);
  }
  if (payload.skippedStep) {
    skippedSet.add(payload.skippedStep);
  }

  org.onboarding = {
    currentStep: payload.currentStep ?? current.currentStep ?? 1,
    completedSteps: Array.from(completedSet).sort((a, b) => a - b),
    skippedSteps: Array.from(skippedSet).sort((a, b) => a - b),
    isCompleted: payload.isCompleted !== undefined ? payload.isCompleted : Boolean(current.isCompleted),
    completedAt:
      payload.isCompleted === true && !current.completedAt
        ? new Date()
        : current.completedAt,
    updatedAt: new Date(),
  };

  if (payload.defaultWarehouseId !== undefined) {
    org.settings = {
      ...(org.settings?.toObject?.() || org.settings || {}),
      defaultWarehouseId: payload.defaultWarehouseId || undefined,
    };
  }

  if (payload.storefront) {
    org.storefront = {
      ...(org.storefront?.toObject?.() || org.storefront || {}),
      ...payload.storefront,
    };
  }

  await org.save();

  await recordAudit({
    organizationId: org._id,
    userId: actorId,
    action: 'ONBOARDING_UPDATED',
    entityType: 'Organization',
    entityId: org._id,
    metadata: {
      currentStep: org.onboarding.currentStep,
      isCompleted: org.onboarding.isCompleted,
    },
  }).catch(() => {});

  return getOnboardingState(org._id);
};
