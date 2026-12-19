import { Router } from 'express';
import { getHealthStatus } from '../controllers/health.controller.js';
import { createNotImplementedRouter } from './notImplemented.routes.js';
import authRoutes from '../modules/auth/auth.routes.js';
import organizationRoutes from '../modules/organizations/organization.routes.js';
import userRoutes from '../modules/users/user.routes.js';
import roleRoutes from '../modules/roles/role.routes.js';
import warehouseRoutes from '../modules/warehouses/warehouse.routes.js';
import locationRoutes from '../modules/locations/location.routes.js';
import productRoutes from '../modules/products/product.routes.js';
import categoryRoutes from '../modules/categories/category.routes.js';
import supplierRoutes from '../modules/suppliers/supplier.routes.js';
import customerRoutes from '../modules/customers/customer.routes.js';
import inventoryRoutes from '../modules/inventory/inventory.routes.js';
import batchRoutes from '../modules/batches/batch.routes.js';
import codeRoutes from '../modules/codes/code.routes.js';
import stockMovementRoutes from '../modules/stockMovements/stockMovement.routes.js';
import purchaseOrderRoutes from '../modules/purchaseOrders/purchaseOrder.routes.js';
import salesOrderRoutes from '../modules/salesOrders/salesOrder.routes.js';
import transferRoutes from '../modules/transfers/transfer.routes.js';
import recallRoutes from '../modules/recalls/recall.routes.js';
import notificationRoutes from '../modules/notifications/notification.routes.js';
import dashboardRoutes from '../modules/dashboard/dashboard.routes.js';
import reportRoutes from '../modules/reports/report.routes.js';
import analyticsRoutes from '../modules/analytics/analytics.routes.js';
import auditLogRoutes from '../modules/auditLogs/auditLog.routes.js';
import settingsRoutes from '../modules/settings/settings.routes.js';
import fileRoutes from '../modules/files/file.routes.js';
import employeeRoutes from '../modules/employee/employee.routes.js';
import publicStoreRoutes from '../modules/publicStore/publicStore.routes.js';

const router = Router();

router.get('/health', getHealthStatus);

// Core & Admin
router.use('/auth', authRoutes);
router.use('/organizations', organizationRoutes);
router.use('/users', userRoutes);
router.use('/roles', roleRoutes);
router.use('/settings', settingsRoutes);
router.use('/files', fileRoutes);
router.use('/employee', employeeRoutes);
router.use('/public/store', publicStoreRoutes);

// Catalog & Network
router.use('/products', productRoutes);
router.use('/categories', categoryRoutes);
router.use('/suppliers', supplierRoutes);
router.use('/customers', customerRoutes);
router.use('/warehouses', warehouseRoutes);
router.use('/locations', locationRoutes);

// Inventory, Batches & Traceability
router.use('/inventory', inventoryRoutes);
router.use('/batches', batchRoutes);
router.use('/codes', codeRoutes);
router.use('/stock-movements', stockMovementRoutes);
router.use('/traceability', createNotImplementedRouter('Traceability'));

// Orders, Transfers & Recalls
router.use('/purchase-orders', purchaseOrderRoutes);
router.use('/sales-orders', salesOrderRoutes);
router.use('/transfers', transferRoutes);
router.use('/recalls', recallRoutes);

// Notifications, Reports & Audit
router.use('/notifications', notificationRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/reports', reportRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/audit-logs', auditLogRoutes);

export default router;
