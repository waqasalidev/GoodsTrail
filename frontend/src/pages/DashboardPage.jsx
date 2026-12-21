import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Package,
  Warehouse,
  Boxes,
  DollarSign,
  AlertTriangle,
  PackageX,
  ClipboardList,
  ShoppingCart,
  RefreshCw,
  GitBranch,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
} from 'recharts';
import { api, getErrorMessage } from '../services/api';
import { useOrgCurrency } from '../hooks/useOrgCurrency';
import { formatCurrency } from '../utils/formatters';
import { OperationsTriptych } from '../components/dashboard/OperationsTriptych';
import {
  fetchDashboardOverview,
  fetchInventorySummary,
  fetchOrderSummary,
  fetchStockMovements,
  fetchLowStock,
  fetchRecentActivity,
} from '../features/dashboard';
import {
  StatCard,
  ChartCard,
  FilterBar,
  Select,
  Input,
  Badge,
  Button,
  LoadingState,
  ErrorState,
  EmptyState,
} from '../components/ui';

export function DashboardPage() {
  const currency = useOrgCurrency();
  const [warehouseId, setWarehouseId] = useState('');
  const [category, setCategory] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const filterParams = {
    ...(warehouseId ? { warehouseId } : {}),
    ...(category ? { category } : {}),
    ...(startDate ? { startDate } : {}),
    ...(endDate ? { endDate } : {}),
  };

  const warehousesQuery = useQuery({
    queryKey: ['warehouses-filter'],
    queryFn: () => api.get('/warehouses?limit=100').then((r) => r.data.data || []),
  });

  const overviewQuery = useQuery({
    queryKey: ['dashboard', 'overview', filterParams],
    queryFn: () => fetchDashboardOverview(filterParams),
  });

  const inventorySummaryQuery = useQuery({
    queryKey: ['dashboard', 'inventory-summary', filterParams],
    queryFn: () => fetchInventorySummary(filterParams),
  });

  const orderSummaryQuery = useQuery({
    queryKey: ['dashboard', 'order-summary', filterParams],
    queryFn: () => fetchOrderSummary(filterParams),
  });

  const movementsQuery = useQuery({
    queryKey: ['dashboard', 'stock-movements', filterParams],
    queryFn: () => fetchStockMovements(filterParams),
  });

  const lowStockQuery = useQuery({
    queryKey: ['dashboard', 'low-stock', filterParams],
    queryFn: () => fetchLowStock({ ...filterParams, limit: 8 }),
  });

  const activityQuery = useQuery({
    queryKey: ['dashboard', 'recent-activity', filterParams],
    queryFn: () => fetchRecentActivity({ ...filterParams, limit: 8 }),
  });

  const refetchAll = () => {
    overviewQuery.refetch();
    inventorySummaryQuery.refetch();
    orderSummaryQuery.refetch();
    movementsQuery.refetch();
    lowStockQuery.refetch();
    activityQuery.refetch();
  };

  if (overviewQuery.isLoading) {
    return <LoadingState message="Loading live organization dashboard..." rows={6} />;
  }

  if (overviewQuery.isError) {
    return <ErrorState message={getErrorMessage(overviewQuery.error)} onRetry={refetchAll} />;
  }

  const kpis = overviewQuery.data?.kpis || {};
  const categories = overviewQuery.data?.availableCategories || [];
  const invSummary = inventorySummaryQuery.data || {};
  const orderSummary = orderSummaryQuery.data || {};
  const movementTrends = movementsQuery.data?.trends || [];
  const lowStockItems = lowStockQuery.data?.data || [];
  const activities = activityQuery.data?.data || [];

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Responsive Command Hero */}
      <div className="rounded-2xl bg-gradient-to-r from-navy-950 via-navy-900 to-navy-800 text-white p-5 sm:p-6 border border-navy-800 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="hidden sm:flex w-14 h-14 rounded-2xl bg-teal-500/15 border border-teal-400/30 items-center justify-center shrink-0">
            <svg viewBox="0 0 64 64" fill="none" className="w-9 h-9">
              <path d="M20 18L32 12L44 18V30L32 36L20 30V18Z" stroke="#2dd4bf" strokeWidth="3.2" strokeLinejoin="round" />
              <path d="M20 18L32 24L44 18M32 24V36" stroke="#2dd4bf" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M15 45C21 45 24 39 32 39C40 39 42 47 49 47" stroke="#5eead4" strokeWidth="3" strokeLinecap="round" strokeDasharray="4 3" />
              <circle cx="15" cy="45" r="3.5" fill="#2dd4bf" />
              <circle cx="49" cy="47" r="3.8" fill="#14b8a6" />
            </svg>
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-400">
              GoodsTrail Command Center
            </p>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Supply Chain Overview</h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
              Live inventory, order pipeline, and batch traceability metrics.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={refetchAll} className="bg-white/10 text-white border-white/20 hover:bg-white/20">
            <RefreshCw className="w-4 h-4" />
            Refresh
          </Button>
          <Link to="/products" className="contents sm:block">
            <Button variant="outline" size="sm" className="w-full sm:w-auto bg-white/10 text-white border-white/20 hover:bg-white/20">
              <Package className="w-4 h-4" />
              Product Catalog
            </Button>
          </Link>
          <Link to="/inventory" className="contents sm:block">
            <Button variant="primary" size="sm" className="w-full sm:w-auto bg-white text-navy-950 hover:bg-slate-100">
              <Boxes className="w-4 h-4" />
              Manage Stock
            </Button>
          </Link>
          <Link to="/traceability" className="contents sm:block">
            <Button variant="accent" size="sm" className="w-full sm:w-auto">
              <GitBranch className="w-4 h-4" />
              Trace Batch
            </Button>
          </Link>
        </div>
      </div>

      {/* Operations Triptych Showcase */}
      <OperationsTriptych kpis={kpis} currency={currency} />

      {/* Real API Filters */}
      <FilterBar>
        <div className="w-full sm:w-48">
          <Select value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)}>
            <option value="">All Warehouses</option>
            {(warehousesQuery.data || []).map((w) => (
              <option key={w._id} value={w._id}>
                {w.name} ({w.code})
              </option>
            ))}
          </Select>
        </div>
        <div className="w-full sm:w-44">
          <Select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </Select>
        </div>
        <div className="w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <Input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            aria-label="Start date"
          />
          <span className="hidden sm:inline text-xs text-slate-400">to</span>
          <Input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            aria-label="End date"
          />
        </div>
        {(warehouseId || category || startDate || endDate) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setWarehouseId('');
              setCategory('');
              setStartDate('');
              setEndDate('');
            }}
          >
            Clear Filters
          </Button>
        )}
      </FilterBar>

      {/* 8 Real KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          title="Total Products"
          value={kpis.totalProducts ?? 0}
          subtitle="Active catalog SKUs"
          icon={Package}
          accent="navy"
        />
        <StatCard
          title="Total Warehouses"
          value={kpis.totalWarehouses ?? 0}
          subtitle="Active storage facilities"
          icon={Warehouse}
          accent="teal"
        />
        <StatCard
          title="Inventory Units"
          value={Number(kpis.totalInventoryUnits || 0).toLocaleString()}
          subtitle="On-hand physical units"
          icon={Boxes}
          accent="navy"
        />
        <StatCard
          title="Inventory Value"
          value={formatCurrency(kpis.totalInventoryValue || 0, currency)}
          subtitle="Cost-basis valuation"
          icon={DollarSign}
          accent="emerald"
        />
        <StatCard
          title="Low Stock Products"
          value={kpis.lowStockProducts ?? 0}
          subtitle="At or below reorder level"
          icon={AlertTriangle}
          accent={kpis.lowStockProducts > 0 ? 'amber' : 'teal'}
        />
        <StatCard
          title="Out of Stock"
          value={kpis.outOfStockProducts ?? 0}
          subtitle="Zero available units"
          icon={PackageX}
          accent={kpis.outOfStockProducts > 0 ? 'rose' : 'teal'}
        />
        <StatCard
          title="Pending Purchase Orders"
          value={kpis.pendingPurchaseOrders ?? 0}
          subtitle="Draft / Submitted / Approved"
          icon={ClipboardList}
          accent="teal"
        />
        <StatCard
          title="Pending Sales Orders"
          value={kpis.pendingSalesOrders ?? 0}
          subtitle="Draft / Confirmed / Reserved"
          icon={ShoppingCart}
          accent="navy"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard title="Stock Movement Trends" subtitle="Inbound vs outbound movement volume">
          {movementTrends.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={movementTrends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="inbound" name="Inbound" stroke="#0d9488" fill="#ccfbf1" />
                  <Area type="monotone" dataKey="outbound" name="Outbound" stroke="#0f213d" fill="#e2e8f0" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState title="No stock movements yet" description="Receive or dispatch stock to view movement trends." />
          )}
        </ChartCard>

        <ChartCard title="Inventory Value by Warehouse" subtitle="On-hand valuation across warehouses">
          {(invSummary.valueByWarehouse || []).length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={invSummary.valueByWarehouse}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="value" name="Value ($)" fill="#0f213d" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="onHandQty" name="Units" fill="#14b8a6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState title="No warehouse inventory" description="Receive stock into a warehouse to view valuation." />
          )}
        </ChartCard>

        <ChartCard title="Stock Distribution by Category" subtitle="Units held per product category">
          {(invSummary.distributionByCategory || []).length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={invSummary.distributionByCategory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="units" name="Units" fill="#0d9488" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState title="No category data" description="Add products and receive stock to view category distribution." />
          )}
        </ChartCard>

        <ChartCard title="Monthly Order Trends" subtitle="Purchase orders vs sales orders by month">
          {(orderSummary.monthlyOrderTrends || []).length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={orderSummary.monthlyOrderTrends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="purchaseOrders" name="Purchase Orders" fill="#0f213d" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="salesOrders" name="Sales Orders" fill="#14b8a6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState title="No order history" description="Create purchase or sales orders to view monthly trends." />
          )}
        </ChartCard>
      </div>

      {/* Low Stock Alerts & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard
          title="Low Stock &amp; Out-of-Stock Alerts"
          subtitle="Products at or below configured reorder level"
          actions={
            <Link to="/reports" className="text-xs text-teal-600 hover:underline">
              Full report
            </Link>
          }
        >
          {lowStockItems.length > 0 ? (
            <>
              <div className="sm:hidden divide-y divide-slate-100 dark:divide-slate-800">
                {lowStockItems.map((item) => (
                  <div key={item._id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {item.productName}
                      </p>
                      <p className="text-[11px] font-mono text-slate-400">
                        {item.sku} · {item.warehouseCode} ·{' '}
                        <span className="text-rose-600 font-semibold">{item.availableQty}</span>/{item.reorderLevel}
                      </p>
                    </div>
                    <Badge status={item.alertStatus === 'OUT_OF_STOCK' ? 'CRITICAL' : 'WARNING'}>
                      {item.alertStatus}
                    </Badge>
                  </div>
                ))}
              </div>
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 uppercase">
                      <th className="py-2">Product</th>
                      <th className="py-2">Warehouse</th>
                      <th className="py-2">Avail / Min</th>
                      <th className="py-2">Alert</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {lowStockItems.map((item) => (
                      <tr key={item._id}>
                        <td className="py-2.5">
                          <p className="font-medium text-slate-800 dark:text-slate-200">{item.productName}</p>
                          <p className="text-xs font-mono text-slate-400">{item.sku}</p>
                        </td>
                        <td className="py-2.5 text-xs">{item.warehouseCode}</td>
                        <td className="py-2.5 text-xs">
                          <strong className="text-rose-600">{item.availableQty}</strong> / {item.reorderLevel}
                        </td>
                        <td className="py-2.5">
                          <Badge status={item.alertStatus === 'OUT_OF_STOCK' ? 'CRITICAL' : 'WARNING'}>
                            {item.alertStatus}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <EmptyState title="No low stock alerts" description="All stocked products are above reorder thresholds." />
          )}
        </ChartCard>

        <ChartCard
          title="Recent Organization Activity"
          subtitle="Live audit logs and stock movement events"
          actions={
            <Link to="/inventory" className="text-xs text-teal-600 hover:underline">
              Stock ledger
            </Link>
          }
        >
          {activities.length > 0 ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {activities.map((a) => (
                <div key={`${a.kind}-${a.id}`} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {a.title}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {a.subtitle} · by {a.actor}
                    </p>
                  </div>
                  <span className="text-[11px] text-slate-400 whitespace-nowrap">
                    {new Date(a.timestamp).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="No recent activity" description="Actions across your organization will appear here." />
          )}
        </ChartCard>
      </div>
    </div>
  );
}
