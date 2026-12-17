import { Router } from 'express';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import * as dashboardController from './dashboard.controller.js';

const router = Router();
router.use(authenticate);
router.use(requirePermission(PERMISSIONS.ANALYTICS_READ));

router.get('/overview', dashboardController.overview);
router.get('/inventory-summary', dashboardController.inventorySummary);
router.get('/order-summary', dashboardController.orderSummary);
router.get('/stock-movements', dashboardController.stockMovements);
router.get('/low-stock', dashboardController.lowStock);
router.get('/recent-activity', dashboardController.recentActivity);

export default router;
