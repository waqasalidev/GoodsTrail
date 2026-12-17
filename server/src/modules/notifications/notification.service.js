import { Notification } from './notification.model.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';

let ioInstance = null;

export const setSocketIO = (io) => {
  ioInstance = io;
};

export const createNotification = async ({
  organizationId,
  userId = null,
  type = 'SYSTEM',
  severity = 'INFO',
  title,
  message,
  entityType = null,
  entityId = null,
}) => {
  const notification = await Notification.create({
    organizationId,
    userId,
    type,
    severity,
    title,
    message,
    entityType,
    entityId: entityId ? String(entityId) : undefined,
  });

  if (ioInstance) {
    ioInstance.to(`org:${organizationId.toString()}`).emit('notification:new', notification);
  }

  return notification;
};

export const listNotifications = async (organizationId, query = {}) => {
  const { page, limit, skip } = getPaginationParams(query);
  const filter = { organizationId };
  if (query.unreadOnly === 'true') {
    filter.isRead = false;
  }

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ organizationId, isRead: false }),
  ]);

  return {
    items,
    meta: { ...buildPaginationMeta({ page, limit, total }), unreadCount },
  };
};

export const markNotificationRead = async (organizationId, id) => {
  return Notification.findOneAndUpdate(
    { _id: id, organizationId },
    { $set: { isRead: true } },
    { new: true }
  ).lean();
};

export const markAllRead = async (organizationId) => {
  await Notification.updateMany({ organizationId, isRead: false }, { $set: { isRead: true } });
  return { updated: true };
};
