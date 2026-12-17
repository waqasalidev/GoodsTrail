import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { setSocketIO } from '../modules/notifications/notification.service.js';

export const initSocketServer = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: env.clientUrl.split(',').map((s) => s.trim()),
      credentials: true,
    },
  });

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Authentication required'));
      const decoded = jwt.verify(token, env.jwtAccessSecret);
      socket.userId = decoded.sub;
      socket.organizationId = decoded.org;
      return next();
    } catch {
      return next(new Error('Invalid socket token'));
    }
  });

  io.on('connection', (socket) => {
    if (socket.organizationId) {
      socket.join(`org:${socket.organizationId}`);
    }
  });

  setSocketIO(io);
  return io;
};
