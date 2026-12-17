import { Router } from 'express';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import * as reportController from './report.controller.js';

const router = Router();
router.use(authenticate);
router.use(requirePermission(PERMISSIONS.ANALYTICS_READ));

router.get('/inventory', reportController.getReport('inventory'));
router.get('/stock-movements', reportController.getReport('stock-movements'));
router.get('/sales', reportController.getReport('sales'));
router.get('/purchases', reportController.getReport('purchases'));
router.get('/warehouse', reportController.getReport('warehouse'));
router.get('/low-stock', reportController.getReport('low-stock'));
router.get('/expiry', reportController.getReport('expiry'));
router.get('/recalls', reportController.getReport('recalls'));
router.get('/valuation', reportController.getReport('valuation'));
router.get('/:type/export', reportController.exportReport);

export default router;
