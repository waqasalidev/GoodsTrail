import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  Warehouse,
  DollarSign,
  AlertTriangle,
  ClipboardList,
  ShoppingCart,
  Clock,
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
import { StatCard } from '../components/ui/StatCard';
import { Badge } from '../components/ui/Badge';

export function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/analytics/dashboard')
      .then((res) => setData(res.data.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 bg-white rounded-xl border border-slate-200 animate-pulse" />
          ))}
        </div>
        <div className="h-72 bg-white rounded-xl border border-slate-200 animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
        {error}
      </div>
    );
  }

  const kpis = data?.kpis || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Supply Chain Overview</h1>
          <p className="text-sm text-slate-500">
            Real-time inventory health, order pipeline, and batch expiry intelligence.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/inventory"
            className="px-4 py-2 bg-navy-900 text-white text-sm font-medium rounded-lg hover:bg-navy-800"
          >
            Manage Stock
          </Link>
          <Link
            to="/traceability"
            className="px-4 py-2 bg-teal-600 text-white text-sm font-medium rounded-lg hover:bg-teal-500"
          >
            Trace Batch
          </Link>
        </div>
      </div>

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
          title="Open Orders"
          value={(kpis.pendingPurchaseOrders ?? 0) + (kpis.pendingSalesOrders ?? 0)}
          subtitle={`${kpis.pendingPurchaseOrders ?? 0} POs · ${kpis.pendingSalesOrders ?? 0} SOs`}
          icon={ClipboardList}
          accent="teal"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-800 mb-4">
            14-Day Stock Movement Trends
          </h2>
          {data?.inventoryTrends?.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.inventoryTrends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="inbound"
                    name="Inbound"
                    stroke="#0d9488"
                    fill="#ccfbf1"
                  />
                  <Area
                    type="monotone"
                    dataKey="outbound"
                    name="Outbound"
                    stroke="#0f213d"
                    fill="#e2e8f0"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-sm text-slate-400">
              No stock movements recorded in the last 14 days.
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-800 mb-4">Warehouse Stock Distribution</h2>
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
        </div>
      </div>

      {/* Bottom Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-500" />
              Expiring Batches (Next 30 Days)
            </h2>
            <Link to="/batches" className="text-xs text-teal-600 hover:underline">
              View all
            </Link>
          </div>
          {data?.expiringBatches?.length > 0 ? (
            <div className="divide-y divide-slate-100 text-sm">
              {data.expiringBatches.map((b) => (
                <div key={b._id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <Link
                      to={`/batches/${b._id}`}
                      className="font-mono text-xs font-semibold text-navy-900 hover:underline"
                    >
                      {b.batchNumber}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {b.productId?.name} · {b.warehouseId?.code}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-semibold text-amber-700">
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
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-teal-600" />
              Recent Stock Movements
            </h2>
            <Link to="/inventory" className="text-xs text-teal-600 hover:underline">
              Full ledger
            </Link>
          </div>
          {data?.recentMovements?.length > 0 ? (
            <div className="divide-y divide-slate-100 text-sm">
              {data.recentMovements.map((m) => (
                <div key={m._id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-800">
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
        </div>
      </div>
    </div>
  );
}
