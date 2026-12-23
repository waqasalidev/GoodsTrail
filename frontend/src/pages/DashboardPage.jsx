import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Package,
  Boxes,
  Warehouse,
  AlertTriangle,
  Clock,
  ShieldAlert,
  BarChart3,
  PieChart as PieChartIcon,
  Activity,
  MapPin,
  Calendar,
  CheckCircle2,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { api, getErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import {
  fetchDashboardOverview,
  fetchInventorySummary,
  fetchStockMovements,
  fetchLowStock,
  fetchRecentActivity,
} from '../features/dashboard';
import { LoadingState, ErrorState, EmptyState } from '../components/ui';

function KpiCard({ title, value, subtitle, icon: Icon, iconBg, iconColor, delay = 0 }) {
  return (
    <div
      style={{ animationDelay: `${delay}ms` }}
      className="animate-fade-in-up min-w-0 bg-white dark:bg-slate-900 rounded-2xl border border-[#E5EDF5] dark:border-slate-800 p-3.5 sm:p-4 shadow-[0_2px_10px_rgba(16,33,63,0.03)] hover:shadow-[0_6px_18px_rgba(16,33,63,0.06)] hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between min-h-[104px] sm:min-h-[120px]"
    >
      <div className="flex items-start gap-2 sm:gap-2.5 min-w-0">
        <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-xl ${iconBg} ${iconColor} flex items-center justify-center shrink-0`}>
          <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </div>
        <span className="text-[11px] sm:text-xs font-semibold text-[#64748B] dark:text-slate-400 leading-snug break-words">
          {title}
        </span>
      </div>
      <div className="mt-2.5 sm:mt-3 min-w-0">
        <p className="text-xl sm:text-2xl font-bold text-[#10213F] dark:text-slate-100 tracking-tight leading-none tabular-nums">
          {value}
        </p>
        <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-1 sm:mt-1.5 leading-snug">{subtitle}</p>
      </div>
    </div>
  );
}

const getGreeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

const daysAgoIso = (days) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
};

export function DashboardPage() {
  const { user } = useAuth();
  const [rangeDays, setRangeDays] = useState(7);

  const movementParams = {
    startDate: daysAgoIso(rangeDays),
    endDate: new Date().toISOString().slice(0, 10),
  };

  const overviewQuery = useQuery({
    queryKey: ['dashboard', 'overview'],
    queryFn: () => fetchDashboardOverview({}),
  });

  const inventorySummaryQuery = useQuery({
    queryKey: ['dashboard', 'inventory-summary'],
    queryFn: () => fetchInventorySummary({}),
  });

  const movementsQuery = useQuery({
    queryKey: ['dashboard', 'stock-movements', rangeDays],
    queryFn: () => fetchStockMovements(movementParams),
  });

  const lowStockQuery = useQuery({
    queryKey: ['dashboard', 'low-stock'],
    queryFn: () => fetchLowStock({ limit: 5 }),
  });

  const expiringQuery = useQuery({
    queryKey: ['dashboard', 'expiring-batches'],
    queryFn: () => api.get('/batches/expiring?days=30&limit=5').then((r) => r.data),
  });

  const quarantinedQuery = useQuery({
    queryKey: ['dashboard', 'quarantined-batches'],
    queryFn: () => api.get('/batches?status=QUARANTINED&limit=5').then((r) => r.data),
  });

  const warehousesQuery = useQuery({
    queryKey: ['dashboard', 'warehouses'],
    queryFn: () => api.get('/warehouses?limit=6').then((r) => r.data.data || []),
  });

  const activityQuery = useQuery({
    queryKey: ['dashboard', 'recent-activity'],
    queryFn: () => fetchRecentActivity({ limit: 6 }),
  });

  const refetchAll = () => {
    overviewQuery.refetch();
    inventorySummaryQuery.refetch();
    movementsQuery.refetch();
    lowStockQuery.refetch();
    expiringQuery.refetch();
    quarantinedQuery.refetch();
    warehousesQuery.refetch();
    activityQuery.refetch();
  };

  if (overviewQuery.isLoading) {
    return <LoadingState message="Loading GoodsTrail dashboard..." rows={6} />;
  }

  if (overviewQuery.isError) {
    return <ErrorState message={getErrorMessage(overviewQuery.error)} onRetry={refetchAll} />;
  }

  const kpis = overviewQuery.data?.kpis || {};
  const invSummary = inventorySummaryQuery.data || {};
  const movementTrends = movementsQuery.data?.trends || [];
  const lowStockItems = lowStockQuery.data?.data || [];
  const expiringBatches = expiringQuery.data?.data || [];
  const quarantinedBatches = quarantinedQuery.data?.data || [];
  const quarantinedCount = quarantinedQuery.data?.meta?.total ?? quarantinedBatches.length;
  const warehouses = warehousesQuery.data || [];
  const activities = activityQuery.data?.data || [];

  const totalProducts = kpis.totalProducts ?? 0;
  const lowCount = (kpis.lowStockProducts ?? 0) + (kpis.outOfStockProducts ?? 0);
  const expiringCount = kpis.expiringBatchesCount ?? 0;
  const inStockCount = Math.max(0, totalProducts - lowCount);

  const healthSegments = [
    { name: 'In Stock', value: inStockCount, color: '#16B8B0' },
    { name: 'Low Stock', value: lowCount, color: '#F59E0B' },
    { name: 'Expiring Soon', value: expiringCount, color: '#3B82F6' },
    { name: 'Quarantined', value: quarantinedCount, color: '#8B5CF6' },
  ];
  const healthTotal = healthSegments.reduce((s, d) => s + d.value, 0);
  const healthyPct = healthTotal > 0 ? Math.round((inStockCount / healthTotal) * 100) : 100;

  // Build warehouse stock map from inventory-summary
  const whStockMap = new Map(
    (invSummary.valueByWarehouse || []).map((w) => [String(w.warehouseId || w.code), w.onHandQty || 0])
  );
  const maxWhQty = Math.max(
    1,
    ...warehouses.map((w) => whStockMap.get(String(w._id)) ?? whStockMap.get(String(w.code)) ?? 0)
  );

  // Merge real attention items (low stock, expiring, quarantined)
  const attentionItems = [
    ...lowStockItems.slice(0, 2).map((item) => ({
      id: `ls-${item._id}`,
      title: item.productName,
      badge: item.alertStatus === 'OUT_OF_STOCK' ? 'Out of Stock' : 'Low Stock',
      badgeCls: 'bg-rose-50 text-rose-700 border-rose-200',
      detail: `${item.availableQty} left (${item.warehouseCode})`,
      to: item.productId ? `/products/${item.productId}` : '/inventory',
    })),
    ...expiringBatches.slice(0, 2).map((b) => ({
      id: `exp-${b._id}`,
      title: b.productId?.name || b.batchNumber,
      badge: 'Expiring Soon',
      badgeCls: 'bg-amber-50 text-amber-700 border-amber-200',
      detail: b.expiryDate ? `Exp ${new Date(b.expiryDate).toLocaleDateString()}` : b.batchNumber,
      to: `/batches/${b._id}`,
    })),
    ...quarantinedBatches.slice(0, 2).map((b) => ({
      id: `q-${b._id}`,
      title: b.productId?.name || b.batchNumber,
      badge: 'Quarantined',
      badgeCls: 'bg-purple-50 text-purple-700 border-purple-200',
      detail: `Batch ${b.batchNumber}`,
      to: `/batches/${b._id}`,
    })),
  ].slice(0, 4);

  const firstName = user?.name?.split(' ')[0] || 'there';
  const todayLabel = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="space-y-5">
      {/* Compact Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#10213F] dark:text-slate-100 tracking-tight">
            {getGreeting()}, {firstName}
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400 mt-0.5">
            Live inventory, batch health, and warehouse operations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-[#E5EDF5] dark:border-slate-800 text-xs font-medium text-[#64748B] dark:text-slate-300">
            <Calendar className="w-3.5 h-3.5 text-[#079FAD]" />
            {todayLabel}
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            All Systems Operational
          </span>
          <button
            type="button"
            onClick={refetchAll}
            className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-[#E5EDF5] dark:border-slate-800 text-[#64748B] hover:text-[#079FAD] transition-colors"
            title="Refresh dashboard"
            aria-label="Refresh dashboard"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 2xl:grid-cols-6 gap-2.5 sm:gap-3.5">
        <KpiCard
          title="Total Products"
          value={totalProducts.toLocaleString()}
          subtitle="Catalog items"
          icon={Package}
          iconBg="bg-teal-50 dark:bg-teal-950/50"
          iconColor="text-[#079FAD]"
        />
        <KpiCard
          title="Inventory Units"
          value={Number(kpis.totalInventoryUnits || 0).toLocaleString()}
          subtitle="Across warehouses"
          icon={Boxes}
          iconBg="bg-sky-50 dark:bg-sky-950/50"
          iconColor="text-sky-600"
        />
        <KpiCard
          title="Active Warehouses"
          value={kpis.totalWarehouses ?? 0}
          subtitle="All locations"
          icon={Warehouse}
          iconBg="bg-indigo-50 dark:bg-indigo-950/50"
          iconColor="text-indigo-600"
        />
        <KpiCard
          title="Low Stock Items"
          value={kpis.lowStockProducts ?? 0}
          subtitle="Needs attention"
          icon={AlertTriangle}
          iconBg="bg-amber-50 dark:bg-amber-950/50"
          iconColor="text-amber-600"
        />
        <KpiCard
          title="Expiring Batches"
          value={expiringCount}
          subtitle="Next 30 days"
          icon={Clock}
          iconBg="bg-emerald-50 dark:bg-emerald-950/50"
          iconColor="text-emerald-600"
        />
        <KpiCard
          title="Quarantined Batches"
          value={quarantinedCount}
          subtitle="Under review"
          icon={ShieldAlert}
          iconBg="bg-rose-50 dark:bg-rose-950/50"
          iconColor="text-rose-600"
        />
      </div>

      {/* 2 Analytics Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-fade-in-up" style={{ animationDelay: '120ms' }}>
        {/* Inventory Movement */}
        <div className="lg:col-span-7 min-w-0 bg-white dark:bg-slate-900 rounded-2xl border border-[#E5EDF5] dark:border-slate-800 p-4 sm:p-5 shadow-[0_2px_10px_rgba(16,33,63,0.03)]">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-[#079FAD] flex items-center justify-center">
                <BarChart3 className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#10213F] dark:text-slate-100">
                  Inventory Movement
                </h2>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  Stock activity over the last {rangeDays} days
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-xl bg-[#F3F7FC] dark:bg-slate-800 p-1 border border-[#E5EDF5] dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setRangeDays(7)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    rangeDays === 7
                      ? 'bg-[#079FAD] text-white shadow-xs'
                      : 'text-[#64748B] hover:text-[#10213F] dark:text-slate-300'
                  }`}
                >
                  7 Days
                </button>
                <button
                  type="button"
                  onClick={() => setRangeDays(30)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    rangeDays === 30
                      ? 'bg-[#079FAD] text-white shadow-xs'
                      : 'text-[#64748B] hover:text-[#10213F] dark:text-slate-300'
                  }`}
                >
                  30 Days
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-4 text-xs text-[#64748B] mb-2">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#16B8B0]" />
              Received
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#1D7AFC]" />
              Issued
            </span>
          </div>

          {movementTrends.length > 0 ? (
            <div className="h-48 sm:h-60 overflow-hidden">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={movementTrends} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EDF5" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="inbound" name="Received" fill="#16B8B0" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="outbound" name="Issued" fill="#1D7AFC" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-60 flex items-center justify-center">
              <EmptyState
                title="No stock movements yet"
                description="Receive or issue stock to view movement trends."
              />
            </div>
          )}
        </div>

        {/* Inventory Health */}
        <div className="lg:col-span-5 min-w-0 bg-white dark:bg-slate-900 rounded-2xl border border-[#E5EDF5] dark:border-slate-800 p-4 sm:p-5 shadow-[0_2px_10px_rgba(16,33,63,0.03)] flex flex-col justify-between">
          <div className="flex items-center gap-2.5 mb-3">
            <div className="w-8 h-8 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-[#079FAD] flex items-center justify-center">
              <PieChartIcon className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[#10213F] dark:text-slate-100">
                Inventory Health
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400">Live stock &amp; batch breakdown</p>
            </div>
          </div>

          {healthTotal > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4 my-2">
              <div className="relative h-44 flex items-center justify-center overflow-hidden">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={healthSegments}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={74}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {healthSegments.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-2xl font-bold text-[#10213F] dark:text-slate-100">{healthyPct}%</span>
                  <span className="text-[11px] font-medium text-[#64748B]">Healthy</span>
                </div>
              </div>

              <div className="space-y-2.5">
                {healthSegments.map((seg) => {
                  const pct = healthTotal > 0 ? Math.round((seg.value / healthTotal) * 100) : 0;
                  return (
                    <div key={seg.name} className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-2 text-[#10213F] dark:text-slate-200 font-medium">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                        {seg.name}
                      </span>
                      <span className="font-semibold text-[#10213F] dark:text-slate-100">
                        {pct}% <span className="text-[#64748B] font-normal">({seg.value})</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="py-8">
              <EmptyState title="No inventory health data" description="Add products and stock to view health status." />
            </div>
          )}

          <div
            className={`mt-3 px-3.5 py-2.5 rounded-xl border text-xs font-medium flex items-center gap-2 ${
              lowCount === 0 && quarantinedCount === 0
                ? 'bg-emerald-50/80 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-300'
                : 'bg-amber-50/80 border-amber-200 text-amber-800 dark:bg-amber-950/30 dark:border-amber-800 dark:text-amber-300'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              {lowCount === 0 && quarantinedCount === 0
                ? 'Your inventory is in good health!'
                : `${lowCount} low/out-of-stock & ${quarantinedCount} quarantined batches need review.`}
            </span>
          </div>
        </div>
      </div>

      {/* 3 Bottom Sections */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {/* Attention Required */}
        <div className="min-w-0 bg-white dark:bg-slate-900 rounded-2xl border border-[#E5EDF5] dark:border-slate-800 p-4 sm:p-5 shadow-[0_2px_10px_rgba(16,33,63,0.03)]">
          <div className="flex items-center justify-between mb-3.5">
            <h2 className="text-sm font-semibold text-[#10213F] dark:text-slate-100 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-500" />
              Attention Required
            </h2>
            <Link to="/inventory" className="text-xs font-semibold text-[#079FAD] hover:underline">
              View All →
            </Link>
          </div>

          {attentionItems.length > 0 ? (
            <div className="divide-y divide-[#E5EDF5] dark:divide-slate-800">
              {attentionItems.map((item) => (
                <Link
                  key={item.id}
                  to={item.to}
                  className="py-2.5 flex items-center justify-between gap-2 hover:bg-[#F3F7FC]/70 dark:hover:bg-slate-800/50 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#10213F] dark:text-slate-200 truncate">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-[#64748B] truncate">{item.detail}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${item.badgeCls}`}>
                      {item.badge}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState title="No alerts" description="No low-stock, expiring, or quarantined items." />
          )}
        </div>

        {/* Warehouse Overview */}
        <div className="min-w-0 bg-white dark:bg-slate-900 rounded-2xl border border-[#E5EDF5] dark:border-slate-800 p-4 sm:p-5 shadow-[0_2px_10px_rgba(16,33,63,0.03)]">
          <div className="flex items-center justify-between mb-3.5">
            <h2 className="text-sm font-semibold text-[#10213F] dark:text-slate-100 flex items-center gap-2">
              <Warehouse className="w-4 h-4 text-[#079FAD]" />
              Warehouse Overview
            </h2>
            <Link to="/warehouses" className="text-xs font-semibold text-[#079FAD] hover:underline">
              View All →
            </Link>
          </div>

          {warehouses.length > 0 ? (
            <div className="space-y-3">
              {warehouses.slice(0, 4).map((wh) => {
                const qty = whStockMap.get(String(wh._id)) ?? whStockMap.get(String(wh.code)) ?? 0;
                const barPct = maxWhQty > 0 ? Math.min(100, Math.round((qty / maxWhQty) * 100)) : 0;
                const online = wh.isActive !== false && wh.status !== 'INACTIVE';
                return (
                  <Link
                    key={wh._id}
                    to={`/warehouses/${wh._id}`}
                    className="block hover:bg-[#F3F7FC]/70 dark:hover:bg-slate-800/50 -mx-2 px-2 py-1.5 rounded-lg transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#10213F] dark:text-slate-200 truncate">{wh.name}</p>
                        <p className="text-[11px] text-[#64748B] inline-flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 shrink-0" />
                          {wh.city || wh.code}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-semibold text-[#10213F] dark:text-slate-200">
                          {qty.toLocaleString()} u
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            online
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {online ? 'Online' : 'Inactive'}
                        </span>
                      </div>
                    </div>
                    <div className="mt-1.5 w-full h-1.5 rounded-full bg-[#F3F7FC] dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#079FAD] to-[#16B8B0]"
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <EmptyState title="No warehouses yet" description="Create a warehouse to track stock by location." />
          )}
        </div>

        {/* Recent Activity */}
        <div className="md:col-span-2 xl:col-span-1 min-w-0 bg-white dark:bg-slate-900 rounded-2xl border border-[#E5EDF5] dark:border-slate-800 p-4 sm:p-5 shadow-[0_2px_10px_rgba(16,33,63,0.03)]">
          <div className="flex items-center justify-between mb-3.5">
            <h2 className="text-sm font-semibold text-[#10213F] dark:text-slate-100 flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#079FAD]" />
              Recent Activity
            </h2>
            <Link to="/inventory" className="text-xs font-semibold text-[#079FAD] hover:underline">
              View All →
            </Link>
          </div>

          {activities.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-[#E5EDF5] dark:border-slate-800 text-[10px] uppercase text-[#64748B]">
                    <th className="py-2 pr-2">Event</th>
                    <th className="py-2 pr-2">Details</th>
                    <th className="py-2 pr-2">By</th>
                    <th className="py-2 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EDF5] dark:divide-slate-800">
                  {activities.slice(0, 5).map((a) => (
                    <tr key={`${a.kind}-${a.id}`}>
                      <td className="py-2 pr-2 font-semibold text-[#10213F] dark:text-slate-200 max-w-[130px] truncate">
                        {a.title}
                      </td>
                      <td className="py-2 pr-2 text-[#64748B] max-w-[130px] truncate">{a.subtitle}</td>
                      <td className="py-2 pr-2 text-[#64748B] whitespace-nowrap">{a.actor}</td>
                      <td className="py-2 text-right text-[#64748B] whitespace-nowrap">
                        {new Date(a.timestamp).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No recent activity" description="Actions across your organization will appear here." />
          )}
        </div>
      </div>
    </div>
  );
}
