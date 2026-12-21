import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../modules/users/user.model.js';
import { Membership } from '../models/Membership.js';
import { setSocketIO } from '../modules/notifications/notification.service.js';

export const initSocketServer = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: env.clientUrl.split(',').map((s) => s.trim().replace(/\/+$/, '')),
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const authHeader = socket.handshake.headers?.authorization;
      const token =
        socket.handshake.auth?.token ||
        (authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null);

      if (!token) return next(new Error('Authentication required'));

      const decoded = jwt.verify(token, env.jwtAccessSecret);
      const user = await User.findById(decoded.sub).lean();
      if (!user || !user.isActive || user.accountStatus === 'SUSPENDED') {
        return next(new Error('User inactive or not found'));
      }

      const orgId = socket.handshake.auth?.organizationId || decoded.org || user.organizationId?.toString();
      if (!orgId) return next(new Error('Organization context required'));

      const membership = await Membership.findOne({
        userId: user._id,
        organizationId: orgId,
        status: 'ACTIVE',
      }).lean();

      if (!membership) {
        return next(new Error('Active organization membership required'));
      }

      socket.userId = user._id.toString();
      socket.organizationId = orgId.toString();
      return next();
    } catch {
      return next(new Error('Invalid socket authentication token'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`org:${socket.organizationId}`);
    socket.join(`user:${socket.userId}`);

    // Prevent arbitrary cross-tenant room subscriptions
    socket.on('subscribe:organization', async (requestedOrgId, ack) => {
      if (!requestedOrgId || requestedOrgId !== socket.organizationId) {
        if (typeof ack === 'function') {
          ack({ ok: false, error: 'Unauthorized organization room subscription' });
        }
        return;
      }
      socket.join(`org:${socket.organizationId}`);
      if (typeof ack === 'function') ack({ ok: true });
    });
  });

  setSocketIO(io);
  return io;
};
