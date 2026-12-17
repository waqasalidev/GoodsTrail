import { AuditLog } from './auditLog.model.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';

export const recordAudit = async ({
  organizationId,
  userId = null,
  action,
  entityType,
  entityId = null,
  metadata = {},
  ip = null,
  userAgent = null,
  session = null,
}) => {
  const doc = new AuditLog({
    organizationId,
    userId,
    action,
    entityType,
    entityId: entityId ? String(entityId) : undefined,
    metadata,
    ip,
    userAgent,
  });
  await doc.save(session ? { session } : undefined);
  return doc;
};

export const listAuditLogs = async (organizationId, query = {}) => {
  const { page, limit, skip, sort } = getPaginationParams(query);
  const filter = { organizationId };
  if (query.entityType) filter.entityType = query.entityType;
  if (query.action) filter.action = { $regex: query.action, $options: 'i' };

  const [items, total] = await Promise.all([
    AuditLog.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('userId', 'name email role')
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ page, limit, total }) };
};
