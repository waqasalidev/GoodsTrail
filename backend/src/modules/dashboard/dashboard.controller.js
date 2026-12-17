import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import * as dashboardService from './dashboard.service.js';

export const overview = asyncHandler(async (req, res) => {
  const data = await dashboardService.getDashboardOverview(req.organizationId, req.query);
  return sendSuccess(res, { data });
});

export const inventorySummary = asyncHandler(async (req, res) => {
  const data = await dashboardService.getInventorySummary(req.organizationId, req.query);
  return sendSuccess(res, { data });
});

export const orderSummary = asyncHandler(async (req, res) => {
  const data = await dashboardService.getOrderSummary(req.organizationId, req.query);
  return sendSuccess(res, { data });
});

export const stockMovements = asyncHandler(async (req, res) => {
  const data = await dashboardService.getStockMovementsSummary(req.organizationId, req.query);
  return sendSuccess(res, { data });
});

export const lowStock = asyncHandler(async (req, res) => {
  const result = await dashboardService.getLowStockAlerts(req.organizationId, req.query);
  return sendSuccess(res, { data: result.items, meta: result.meta });
});

export const recentActivity = asyncHandler(async (req, res) => {
  const result = await dashboardService.getRecentActivity(req.organizationId, req.query);
  return sendSuccess(res, { data: result.items, meta: result.meta });
});
