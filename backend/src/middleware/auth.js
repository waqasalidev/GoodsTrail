import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { User } from '../modules/users/user.model.js';
import { Role } from '../modules/roles/role.model.js';
import { DEFAULT_ROLE_PERMISSIONS } from '../utils/permissions.js';

const attachUserFromToken = async (req, token) => {
  const decoded = jwt.verify(token, env.jwtAccessSecret);
  const user = await User.findById(decoded.sub).populate(
    'organizationId',
    'name slug isActive settings'
  );

  if (!user || !user.isActive || user.accountStatus === 'SUSPENDED') {
    throw new AppError('User account not found or inactive', 401, 'AUTH_INVALID_USER');
  }

  if (!user.organizationId || !user.organizationId.isActive) {
    throw new AppError('Organization is inactive or not found', 403, 'ORG_INACTIVE');
  }

  let rolePermissions = DEFAULT_ROLE_PERMISSIONS[user.role] || [];
  if (user.roleId) {
    const roleDoc = await Role.findOne({
      _id: user.roleId,
      organizationId: user.organizationId._id,
    }).lean();
    if (roleDoc) {
      rolePermissions = roleDoc.permissions || [];
    }
  }

  const effectivePermissions = Array.from(
    new Set([...rolePermissions, ...(user.customPermissions || [])])
  );

  req.user = {
    id: user._id.toString(),
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    isEmailVerified: user.isEmailVerified,
    permissions: effectivePermissions,
    organizationId: user.organizationId._id,
    organization: user.organizationId,
    assignedWarehouses: user.assignedWarehouses || [],
  };
  req.organizationId = user.organizationId._id;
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
