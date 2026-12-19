import { Notification } from './notification.model.js';
import { AppError } from '../../utils/AppError.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';

let ioInstance = null;

export const setSocketIO = (io) => {
  ioInstance = io;
};

export const getSocketIO = () => ioInstance;

export const createNotification = async ({
  organizationId,
  recipientUserId = null,
  userId = null,
  eventType = 'system.info',
  type = 'SYSTEM',
  priority = 'MEDIUM',
  severity = 'INFO',
  title,
  message,
  resourceType = null,
  resourceId = null,
  entityType = null,
  entityId = null,
  dedupeKey = null,
}) => {
  const targetUser = recipientUserId || userId || null;

  if (dedupeKey) {
    const existing = await Notification.findOne({ organizationId, dedupeKey }).lean();
    if (existing) {
      return existing;
    }
  }

  let notification;
  try {
    notification = await Notification.create({
      organizationId,
      recipientUserId: targetUser,
      userId: targetUser,
      eventType,
      type,
      priority,
      severity,
      title,
      message,
      resourceType: resourceType || entityType || undefined,
      resourceId: resourceId || (entityId ? String(entityId) : undefined),
      entityType: entityType || resourceType || undefined,
      entityId: entityId ? String(entityId) : resourceId || undefined,
      dedupeKey: dedupeKey || undefined,
    });
  } catch (err) {
    if (err?.code === 11000 && dedupeKey) {
      return Notification.findOne({ organizationId, dedupeKey }).lean();
    }
    throw err;
  }

  if (ioInstance) {
    const payload = notification.toObject();
    if (targetUser) {
      ioInstance.to(`user:${targetUser.toString()}`).emit('notification:new', payload);
    } else {
      ioInstance.to(`org:${organizationId.toString()}`).emit('notification:new', payload);
    }
  }

  return notification;
};

const buildVisibilityFilter = (organizationId, userId) => ({
  organizationId,
  $or: [{ recipientUserId: userId }, { recipientUserId: null }],
});

export const listNotifications = async (organizationId, userId, query = {}) => {
  const { page, limit, skip } = getPaginationParams(query);
  const filter = buildVisibilityFilter(organizationId, userId);
  if (query.unreadOnly === 'true') {
    filter.isRead = false;
  }
  if (query.eventType) {
    filter.eventType = query.eventType;
  }

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ ...buildVisibilityFilter(organizationId, userId), isRead: false }),
  ]);

  return {
    items,
    meta: { ...buildPaginationMeta({ page, limit, total }), unreadCount },
  };
};

export const getUnreadCount = async (organizationId, userId) => {
  const unreadCount = await Notification.countDocuments({
    ...buildVisibilityFilter(organizationId, userId),
    isRead: false,
  });
  return { unreadCount };
};

export const markNotificationRead = async (organizationId, userId, id) => {
  const item = await Notification.findOneAndUpdate(
    { _id: id, ...buildVisibilityFilter(organizationId, userId) },
    { $set: { isRead: true, readAt: new Date() } },
    { returnDocument: 'after' }
  ).lean();
  if (!item) throw new AppError('Notification not found', 404, 'NOTIFICATION_NOT_FOUND');
  return item;
};

export const markAllRead = async (organizationId, userId) => {
  await Notification.updateMany(
    { ...buildVisibilityFilter(organizationId, userId), isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
  return { updated: true };
};

export const deleteNotification = async (organizationId, userId, id) => {
  const deleted = await Notification.findOneAndDelete({
    _id: id,
    ...buildVisibilityFilter(organizationId, userId),
  }).lean();
  if (!deleted) throw new AppError('Notification not found', 404, 'NOTIFICATION_NOT_FOUND');
  return { deleted: true };
};
