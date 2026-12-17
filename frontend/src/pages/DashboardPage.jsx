import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  DollarSign,
  AlertTriangle,
  ClipboardList,
  Clock,
  ShoppingCart,
  Eye,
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
import { StatCard, ChartCard, Badge, Button, LoadingState, ErrorState } from '../components/ui';
import { PageHeader } from '../layouts/components/PageHeader';

// Clearly separated presentation sample data (only shown when user toggles "Preview Sample Data")
const SAMPLE_DASHBOARD_DATA = {
  kpis: {
    totalProducts: 148,
    totalWarehouses: 4,
    totalInventoryValue: 482950,
    lowStockCount: 6,
    pendingPurchaseOrders: 9,
    pendingSalesOrders: 14,
    expiringBatchesCount: 5,
  },
  inventoryTrends: [
    { date: '2026-12-10', inbound: 420, outbound: 310 },
    { date: '2026-12-11', inbound: 380, outbound: 290 },
    { date: '2026-12-12', inbound: 510, outbound: 405 },
    { date: '2026-12-13', inbound: 290, outbound: 340 },
    { date: '2026-12-14', inbound: 640, outbound: 460 },
    { date: '2026-12-15', inbound: 520, outbound: 495 },
    { date: '2026-12-16', inbound: 710, outbound: 530 },
  ],
  warehousePerformance: [
    { code: 'WH-CEN', onHandQty: 4200, reservedQty: 680 },
    { code: 'WH-EAST', onHandQty: 2850, reservedQty: 410 },
    { code: 'WH-WEST', onHandQty: 3120, reservedQty: 520 },
    { code: 'WH-COLD', onHandQty: 1640, reservedQty: 290 },
  ],
  expiringBatches: [
    {
      _id: 'sample-1',
      batchNumber: 'BCH-2026-AMX9',
      productId: { name: 'Amoxicillin 500mg' },
      warehouseId: { code: 'WH-COLD' },
      expiryDate: '2027-01-05',
      availableQuantity: 240,
    },
    {
      _id: 'sample-2',
      batchNumber: 'BCH-2026-INS4',
      productId: { name: 'Insulin Glargine Vial' },
      warehouseId: { code: 'WH-CEN' },
      expiryDate: '2027-01-12',
      availableQuantity: 95,
    },
  ],
  recentMovements: [
    {
      _id: 'mov-1',
      type: 'RECEIVE',
      quantity: 500,
      productId: { name: 'Amoxicillin 500mg' },
      batchId: { batchNumber: 'BCH-2026-AMX9' },
      warehouseId: { code: 'WH-CEN' },
      reason: 'PO-4019 Received',
    },
    {
      _id: 'mov-2',
      type: 'DISPATCH',
      quantity: -120,
      productId: { name: 'Surgical Gloves Box' },
      batchId: { batchNumber: 'BCH-2026-GLV2' },
      warehouseId: { code: 'WH-EAST' },
      reason: 'SO-8821 Dispatched',
    },
  ],
};

export function DashboardPage() {
  const [liveData, setLiveData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [useSamplePreview, setUseSamplePreview] = useState(false);

  const loadDashboard = () => {
    setLoading(true);
    setError('');
    api
      .get('/analytics/dashboard')
      .then((res) => setLiveData(res.data.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) return <LoadingState message="Loading supply chain overview..." rows={6} />;
  if (error && !useSamplePreview) {
    return <ErrorState message={error} onRetry={loadDashboard} />;
  }

  const data = useSamplePreview ? SAMPLE_DASHBOARD_DATA : liveData;
  const kpis = data?.kpis || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="Supply Chain Overview"
        subtitle="Real-time inventory health, order pipeline, and batch expiry intelligence."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setUseSamplePreview((v) => !v)}
            >
              <Eye className="w-4 h-4" />
              {useSamplePreview ? 'Show Live Data' : 'Preview Sample Data'}
            </Button>
            <Link to="/inventory">
              <Button variant="primary" size="sm">Manage Stock</Button>
            </Link>
            <Link to="/traceability">
              <Button variant="accent" size="sm">Trace Batch</Button>
            </Link>
          </>
        }
      />

      {useSamplePreview && (
        <div className="px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs flex items-center justify-between">
          <span>
            <strong>Sample Preview Mode:</strong> Displaying illustrative presentation data, not live database records.
          </span>
          <button onClick={() => setUseSamplePreview(false)} className="underline font-semibold">
            Exit Preview
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Products"
          value={kpis.totalProducts ?? 0}
          subtitle={`${kpis.totalWarehouses ?? 0} active warehouses`}
          icon={Package}
          accent="navy"
        />
        <StatCard
          title="Inventory Value"
          value={`$${Number(kpis.totalInventoryValue || 0).toLocaleString()}`}
          subtitle="On-hand valuation"
          icon={DollarSign}
          accent="emerald"
        />
        <StatCard
          title="Low Stock Alerts"
          value={kpis.lowStockCount ?? 0}
          subtitle={`${kpis.expiringBatchesCount ?? 0} batches expiring in 30d`}
          icon={AlertTriangle}
          accent={kpis.lowStockCount > 0 ? 'amber' : 'teal'}
        />
        <StatCard
          title="Pending Orders"
          value={(kpis.pendingPurchaseOrders ?? 0) + (kpis.pendingSalesOrders ?? 0)}
          subtitle={`${kpis.pendingPurchaseOrders ?? 0} POs · ${kpis.pendingSalesOrders ?? 0} SOs`}
          icon={ClipboardList}
          accent="teal"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard title="Inventory Overview" subtitle="14-day inbound vs outbound stock movements">
          {data?.inventoryTrends?.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.inventoryTrends}>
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
            <div className="h-64 flex items-center justify-center text-sm text-slate-400">
              No stock movements recorded in the last 14 days.
            </div>
          )}
        </ChartCard>

        <ChartCard title="Warehouse Stock & Allocation" subtitle="On-hand vs reserved inventory by facility">
          {data?.warehousePerformance?.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.warehousePerformance}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="onHandQty" name="On Hand" fill="#0f213d" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="reservedQty" name="Reserved" fill="#14b8a6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-sm text-slate-400">
              Receive stock into a warehouse to view distribution.
            </div>
          )}
        </ChartCard>
      </div>

      {/* Bottom Activity & Expiry Feeds */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard
          title={
            <span className="inline-flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-500" />
              Expiring Batches (Next 30 Days)
            </span>
          }
          actions={
            <Link to="/batches" className="text-xs text-teal-600 hover:underline">
              View all
            </Link>
          }
        >
          {data?.expiringBatches?.length > 0 ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {data.expiringBatches.map((b) => (
                <div key={b._id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <Link
                      to={useSamplePreview ? '/batches' : `/batches/${b._id}`}
                      className="font-mono text-xs font-semibold text-navy-900 dark:text-teal-400 hover:underline"
                    >
                      {b.batchNumber}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {b.productId?.name} · {b.warehouseId?.code}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                      {new Date(b.expiryDate).toLocaleDateString()}
                    </p>
                    <p className="text-xs text-slate-500">{b.availableQuantity} avail</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-400 py-8 text-center">No batches expiring soon.</p>
          )}
        </ChartCard>

        <ChartCard
          title={
            <span className="inline-flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-teal-600" />
              Recent Stock Activity
            </span>
          }
          actions={
            <Link to="/inventory" className="text-xs text-teal-600 hover:underline">
              Full ledger
            </Link>
          }
        >
          {data?.recentMovements?.length > 0 ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {data.recentMovements.map((m) => (
                <div key={m._id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {m.productId?.name || 'Product'}{' '}
                      <span className="font-mono text-slate-400">({m.batchId?.batchNumber})</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {m.warehouseId?.code} · {m.reason || m.referenceType}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge status={m.type} />
                    <span
                      className={`text-xs font-mono font-semibold ${
                        m.quantity >= 0 ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-400 py-8 text-center">No recent movements.</p>
          )}
        </ChartCard>
      </div>
    </div>
  );
}
