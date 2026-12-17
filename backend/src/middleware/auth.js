import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { User } from '../modules/users/user.model.js';
import { Organization } from '../modules/organizations/organization.model.js';
import { Membership } from '../models/Membership.js';
import { Role } from '../modules/roles/role.model.js';
import { DEFAULT_ROLE_PERMISSIONS } from '../utils/permissions.js';

const attachUserFromToken = async (req, token) => {
  const decoded = jwt.verify(token, env.jwtAccessSecret);
  const user = await User.findById(decoded.sub);

  if (!user || !user.isActive || user.accountStatus === 'SUSPENDED') {
    throw new AppError('User account not found or inactive', 401, 'AUTH_INVALID_USER');
  }

  // Resolve requested organizationId from header, JWT claim, or user's active org
  const requestedOrgHeader = req.headers['x-organization-id'];
  const targetOrgId = requestedOrgHeader || decoded.org || user.organizationId?.toString();

  if (!targetOrgId || !mongoose.Types.ObjectId.isValid(targetOrgId)) {
    throw new AppError('Valid organization context required', 403, 'TENANT_CONTEXT_MISSING');
  }

  const [organization, membership] = await Promise.all([
    Organization.findById(targetOrgId).lean(),
    Membership.findOne({ userId: user._id, organizationId: targetOrgId }).lean(),
  ]);

  if (!organization || !organization.isActive || organization.status === 'SUSPENDED') {
    throw new AppError('Organization is inactive or not found', 403, 'ORG_INACTIVE');
  }

  if (!membership) {
    throw new AppError('You are not a member of this organization', 403, 'MEMBERSHIP_REQUIRED');
  }

  if (membership.status !== 'ACTIVE') {
    throw new AppError('Your organization membership is suspended', 403, 'MEMBERSHIP_SUSPENDED');
  }

  let rolePermissions = DEFAULT_ROLE_PERMISSIONS[membership.role] || [];
  if (membership.roleId) {
    const roleDoc = await Role.findOne({
      _id: membership.roleId,
      organizationId: organization._id,
    }).lean();
    if (roleDoc) {
      rolePermissions = roleDoc.permissions || [];
    }
  }

  const effectivePermissions = Array.from(
    new Set([
      ...rolePermissions,
      ...(membership.permissions || []),
      ...(user.customPermissions || []),
    ])
  );

  req.user = {
    id: user._id.toString(),
    _id: user._id,
    name: user.name,
    email: user.email,
    role: membership.role,
    isEmailVerified: user.isEmailVerified,
    permissions: effectivePermissions,
    organizationId: organization._id,
    organization,
    membershipId: membership._id,
    assignedWarehouses: user.assignedWarehouses || [],
  };
  req.organizationId = organization._id;
};

const extractToken = (req) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7);
  }
  return req.cookies?.accessToken || null;
};

export const authenticate = async (req, _res, next) => {
  try {
    const token = extractToken(req);
    if (!token) {
      throw new AppError('Authentication required', 401, 'AUTH_REQUIRED');
    }
    await attachUserFromToken(req, token);
    next();
  } catch (err) {
    next(err);
  }
};

export const requireAuth = authenticate;

export const optionalAuth = async (req, _res, next) => {
  try {
    const token = extractToken(req);
    if (token) {
      await attachUserFromToken(req, token);
    }
  } catch {
    // Ignore invalid/missing tokens for optionalAuth
  }
  next();
};

export const requireVerifiedEmail = (req, _res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required', 401, 'AUTH_REQUIRED'));
  }
  if (!req.user.isEmailVerified) {
    return next(new AppError('Email verification required', 403, 'EMAIL_NOT_VERIFIED'));
  }
  return next();
};

export const requirePermission = (...requiredPermissions) => (req, _res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required', 401, 'AUTH_REQUIRED'));
  }
  const hasAll = requiredPermissions.every((perm) => req.user.permissions.includes(perm));
  if (!hasAll) {
    return next(
      new AppError('Insufficient permissions for this action', 403, 'FORBIDDEN', {
        required: requiredPermissions,
      })
    );
  }
  return next();
};

export const requireRole = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(new AppError('Authentication required', 401, 'AUTH_REQUIRED'));
  }
  if (!allowedRoles.includes(req.user.role)) {
    return next(
      new AppError('Role not authorized for this action', 403, 'FORBIDDEN', {
        allowedRoles,
      })
    );
  }
  return next();
};
