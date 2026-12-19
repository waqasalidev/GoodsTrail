import { User } from './user.model.js';
import { Role } from '../roles/role.model.js';
import { Membership } from '../../models/Membership.js';
import { DEFAULT_ROLE_PERMISSIONS } from '../../utils/permissions.js';
import { AppError } from '../../utils/AppError.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';
import { recordAudit } from '../auditLogs/auditLog.service.js';

export const listUsers = async (organizationId, query = {}) => {
  const { page, limit, skip, sort } = getPaginationParams(query);
  const filter = { organizationId };
  if (query.role) filter.role = query.role;
  if (query.search) {
    filter.$or = [
      { name: { $regex: query.search, $options: 'i' } },
      { email: { $regex: query.search, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    User.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('assignedWarehouses', 'name code')
      .lean(),
    User.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ page, limit, total }) };
};

export const createUser = async (organizationId, payload, actorId) => {
  const existing = await User.findOne({ email: payload.email.toLowerCase() });
  if (existing) {
    throw new AppError('Email already in use', 409, 'EMAIL_EXISTS');
  }

  const roleDoc = await Role.findOne({ organizationId, name: payload.role });
  const passwordHash = await User.hashPassword(payload.password);

  const user = await User.create({
    organizationId,
    name: payload.name,
    email: payload.email.toLowerCase(),
    passwordHash,
    role: payload.role,
    roleId: roleDoc?._id,
    assignedWarehouses: payload.assignedWarehouses || [],
    isEmailVerified: true,
  });

  await Membership.create({
    organizationId,
    userId: user._id,
    role: payload.role,
    roleId: roleDoc?._id,
    permissions: roleDoc?.permissions || DEFAULT_ROLE_PERMISSIONS[payload.role] || [],
    status: 'ACTIVE',
  });

  await recordAudit({
    organizationId,
    userId: actorId,
    action: 'USER_CREATED',
    entityType: 'User',
    entityId: user._id,
    metadata: { email: user.email, role: user.role },
  });

  const clean = user.toObject();
  delete clean.passwordHash;
  return clean;
};

export const updateUser = async (organizationId, targetUserId, payload, actorId) => {
  const update = { ...payload };
  if (payload.role) {
    const roleDoc = await Role.findOne({ organizationId, name: payload.role });
    if (roleDoc) update.roleId = roleDoc._id;
  }

  const user = await User.findOneAndUpdate(
    { _id: targetUserId, organizationId },
    { $set: update },
    { returnDocument: 'after', runValidators: true }
  ).lean();

  if (!user) throw new AppError('User not found in organization', 404, 'USER_NOT_FOUND');

  const membershipUpdate = {};
  if (payload.role) membershipUpdate.role = payload.role;
  if (payload.isActive !== undefined) {
    membershipUpdate.status = payload.isActive ? 'ACTIVE' : 'SUSPENDED';
  }
  if (Object.keys(membershipUpdate).length > 0) {
    await Membership.updateOne({ organizationId, userId: user._id }, { $set: membershipUpdate });
  }

  await recordAudit({
    organizationId,
    userId: actorId,
    action: 'USER_UPDATED',
    entityType: 'User',
    entityId: user._id,
    metadata: payload,
  });

  return user;
};
