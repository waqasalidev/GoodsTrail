import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ClipboardList, DollarSign, Clock } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { Badge, StatCard, LoadingState, ErrorState } from '../components/ui';

export function SupplierDetailsPage() {
  const { id } = useParams();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['supplier', id],
    queryFn: () => api.get(`/suppliers/${id}`).then((r) => r.data.data),
  });

  if (isLoading) return <LoadingState message="Loading supplier profile..." rows={6} />;
  if (isError) return <ErrorState message={getErrorMessage(error)} onRetry={refetch} />;

  const { supplier, metrics = {}, recentPurchases = [], suppliedProducts = [] } = data;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/suppliers" className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">{supplier.name}</h1>
            <Badge status={supplier.status} />
          </div>
          <p className="text-xs text-slate-500">
            {supplier.contactName ? `${supplier.contactName} · ` : ''}
            {supplier.email || 'No email'} · Terms: {supplier.paymentTerms || 'Net 30'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Total Purchase Orders" value={metrics.totalPurchaseOrders ?? 0} icon={ClipboardList} accent="navy" />
        <StatCard title="Total Purchase Value" value={`$${Number(metrics.totalPurchaseValue || 0).toLocaleString()}`} icon={DollarSign} accent="emerald" />
        <StatCard title="Outstanding Orders" value={metrics.outstandingOrders ?? 0} icon={Clock} accent="amber" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-3">Recent Purchase Orders</h2>
          {recentPurchases.length === 0 ? (
            <p className="text-sm text-slate-400">No purchase orders recorded for this supplier yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {recentPurchases.map((po) => (
                <div key={po._id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <p className="font-mono text-xs font-semibold">{po.orderNumber}</p>
                    <p className="text-xs text-slate-500">
                      {po.warehouseId?.code} · ${po.totalAmount?.toLocaleString()}
                    </p>
                  </div>
                  <Badge status={po.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-3">Supplied Products</h2>
          {suppliedProducts.length === 0 ? (
            <p className="text-sm text-slate-400">No supplied products linked via purchase orders yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {suppliedProducts.map((p) => (
                <div key={p._id} className="py-2.5 flex items-center justify-between">
                  <Link to={`/products/${p._id}`} className="font-medium text-teal-600 hover:underline">
                    {p.name}
                  </Link>
                  <span className="font-mono text-xs text-slate-500">{p.sku}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
