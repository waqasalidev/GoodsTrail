import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { apiRateLimiter } from './middleware/rateLimiter.js';
import { sanitizeRequest } from './middleware/sanitize.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

import authRoutes from './modules/auth/auth.routes.js';
import organizationRoutes from './modules/organizations/organization.routes.js';
import userRoutes from './modules/users/user.routes.js';
import roleRoutes from './modules/roles/role.routes.js';
import warehouseRoutes from './modules/warehouses/warehouse.routes.js';
import locationRoutes from './modules/locations/location.routes.js';
import productRoutes from './modules/products/product.routes.js';
import supplierRoutes from './modules/suppliers/supplier.routes.js';
import customerRoutes from './modules/customers/customer.routes.js';
import inventoryRoutes from './modules/inventory/inventory.routes.js';
import batchRoutes from './modules/batches/batch.routes.js';
import stockMovementRoutes from './modules/stockMovements/stockMovement.routes.js';
import purchaseOrderRoutes from './modules/purchaseOrders/purchaseOrder.routes.js';
import salesOrderRoutes from './modules/salesOrders/salesOrder.routes.js';
import transferRoutes from './modules/transfers/transfer.routes.js';
import recallRoutes from './modules/recalls/recall.routes.js';
import notificationRoutes from './modules/notifications/notification.routes.js';
import analyticsRoutes from './modules/analytics/analytics.routes.js';
import auditLogRoutes from './modules/auditLogs/auditLog.routes.js';

export const createApp = () => {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());

  const allowedOrigins = env.clientUrl.split(',').map((o) => o.trim());
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || allowedOrigins.includes(origin)) {
          return cb(null, true);
        }
        return cb(new Error('CORS policy blocked origin'));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());
  app.use(sanitizeRequest);

  if (env.nodeEnv !== 'test') {
    app.use(morgan('short'));
  }

  app.use('/api', apiRateLimiter);

  const healthHandler = (_req, res) => {
    const dbState = mongoose.connection.readyState;
    return res.status(200).json({
      success: true,
      service: 'TraceFlow API',
      status: 'ok',
      dbConnected: dbState === 1,
      timestamp: new Date().toISOString(),
    });
  };

  app.get('/health', healthHandler);
  app.get('/api/v1/health', healthHandler);

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/organizations', organizationRoutes);
  app.use('/api/v1/users', userRoutes);
  app.use('/api/v1/roles', roleRoutes);
  app.use('/api/v1/warehouses', warehouseRoutes);
  app.use('/api/v1/locations', locationRoutes);
  app.use('/api/v1/products', productRoutes);
  app.use('/api/v1/suppliers', supplierRoutes);
  app.use('/api/v1/customers', customerRoutes);
  app.use('/api/v1/inventory', inventoryRoutes);
  app.use('/api/v1/batches', batchRoutes);
  app.use('/api/v1/stock-movements', stockMovementRoutes);
  app.use('/api/v1/purchase-orders', purchaseOrderRoutes);
  app.use('/api/v1/sales-orders', salesOrderRoutes);
  app.use('/api/v1/transfers', transferRoutes);
  app.use('/api/v1/recalls', recallRoutes);
  app.use('/api/v1/notifications', notificationRoutes);
  app.use('/api/v1/analytics', analyticsRoutes);
  app.use('/api/v1/audit-logs', auditLogRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
