import { api } from '../../lib/axios';

export const fetchDashboardOverview = (params) =>
  api.get('/dashboard/overview', { params }).then((r) => r.data.data);

export const fetchInventorySummary = (params) =>
  api.get('/dashboard/inventory-summary', { params }).then((r) => r.data.data);

export const fetchOrderSummary = (params) =>
  api.get('/dashboard/order-summary', { params }).then((r) => r.data.data);

export const fetchStockMovements = (params) =>
  api.get('/dashboard/stock-movements', { params }).then((r) => r.data.data);

export const fetchLowStock = (params) =>
  api.get('/dashboard/low-stock', { params }).then((r) => r.data);

export const fetchRecentActivity = (params) =>
  api.get('/dashboard/recent-activity', { params }).then((r) => r.data);
