import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { User } from '../modules/users/user.model.js';
import { Role } from '../modules/roles/role.model.js';
import { DEFAULT_ROLE_PERMISSIONS } from '../utils/permissions.js';

export const authenticate = async (req, _res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7)
        : req.cookies?.accessToken;

    if (!token) {
      throw new AppError('Authentication required', 401, 'AUTH_REQUIRED');
    }

    const decoded = jwt.verify(token, env.jwtAccessSecret);
    const user = await User.findById(decoded.sub).populate('organizationId', 'name slug isActive settings');

    if (!user || !user.isActive) {
      throw new AppError('User account not found or inactive', 401, 'AUTH_INVALID_USER');
    }

    if (!user.organizationId || !user.organizationId.isActive) {
      throw new AppError('Organization is inactive or not found', 403, 'ORG_INACTIVE');
    }

    // Resolve permissions from Role document or default role map + customPermissions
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
      permissions: effectivePermissions,
      organizationId: user.organizationId._id,
      organization: user.organizationId,
      assignedWarehouses: user.assignedWarehouses || [],
    };
    // Authoritative server-derived tenant context
    req.organizationId = user.organizationId._id;

    next();
  } catch (err) {
    next(err);
  }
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
