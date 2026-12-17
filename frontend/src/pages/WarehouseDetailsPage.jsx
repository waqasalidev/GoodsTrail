import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Package, Boxes, DollarSign, AlertTriangle } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { Badge, StatCard, LoadingState, ErrorState } from '../components/ui';

export function WarehouseDetailsPage() {
  const { id } = useParams();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['warehouse', id],
    queryFn: () => api.get(`/warehouses/${id}`).then((r) => r.data.data),
  });

  if (isLoading) return <LoadingState message="Loading warehouse details..." rows={6} />;
  if (isError) return <ErrorState message={getErrorMessage(error)} onRetry={refetch} />;

  const { warehouse, inventory = [], metrics = {}, recentMovements = [], recentTransfers = [] } = data;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/warehouses" className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">{warehouse.name}</h1>
            <Badge status={warehouse.status || (warehouse.isActive ? 'ACTIVE' : 'INACTIVE')} />
          </div>
          <p className="text-xs font-mono text-slate-500">
            Code: {warehouse.code} · Type: {warehouse.type}
            {warehouse.address?.city ? ` · ${warehouse.address.city}, ${warehouse.address.country || ''}` : ''}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Distinct Products" value={metrics.totalProducts ?? 0} icon={Package} accent="navy" />
        <StatCard title="Total Units" value={Number(metrics.totalUnits || 0).toLocaleString()} icon={Boxes} accent="teal" />
        <StatCard title="Inventory Value" value={`$${Number(metrics.totalValue || 0).toLocaleString()}`} icon={DollarSign} accent="emerald" />
        <StatCard title="Low Stock Items" value={metrics.lowStockCount ?? 0} icon={AlertTriangle} accent={metrics.lowStockCount > 0 ? 'amber' : 'teal'} />
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-3">Warehouse Inventory</h2>
        {inventory.length === 0 ? (
          <p className="text-sm text-slate-400">No stock stored in this warehouse yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 uppercase">
                  <th className="py-2">Product</th>
                  <th className="py-2">SKU</th>
                  <th className="py-2">On Hand</th>
                  <th className="py-2">Reserved</th>
                  <th className="py-2">Available</th>
                  <th className="py-2">Quarantined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {inventory.map((inv) => (
                  <tr key={inv._id}>
                    <td className="py-2.5 font-medium">{inv.productId?.name}</td>
                    <td className="py-2.5 font-mono text-xs">{inv.productId?.sku}</td>
                    <td className="py-2.5">{inv.onHandQty}</td>
                    <td className="py-2.5">{inv.reservedQty}</td>
                    <td className="py-2.5 font-semibold text-teal-600">{inv.availableQty}</td>
                    <td className="py-2.5 text-rose-600">{inv.quarantinedQty}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-3">Recent Stock Movements</h2>
          {recentMovements.length === 0 ? (
            <p className="text-sm text-slate-400">No recent movements.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {recentMovements.map((m) => (
                <div key={m._id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold">{m.productId?.name}</p>
                    <p className="text-xs text-slate-500">{new Date(m.createdAt).toLocaleString()}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge status={m.type} />
                    <span className={`font-mono text-xs font-semibold ${m.quantity >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-3">Recent Transfers</h2>
          {recentTransfers.length === 0 ? (
            <p className="text-sm text-slate-400">No recent transfers.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {recentTransfers.map((t) => (
                <div key={t._id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <p className="font-mono text-xs font-semibold">{t.transferNumber}</p>
                    <p className="text-xs text-slate-500">
                      {t.sourceWarehouseId?.code} → {t.destinationWarehouseId?.code} · {t.quantity} units
                    </p>
                  </div>
                  <Badge status={t.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
