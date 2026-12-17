import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ShoppingCart, DollarSign } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { Badge, StatCard, LoadingState, ErrorState } from '../components/ui';

export function CustomerDetailsPage() {
  const { id } = useParams();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['customer', id],
    queryFn: () => api.get(`/customers/${id}`).then((r) => r.data.data),
  });

  if (isLoading) return <LoadingState message="Loading customer profile..." rows={5} />;
  if (isError) return <ErrorState message={getErrorMessage(error)} onRetry={refetch} />;

  const { customer, metrics = {}, recentOrders = [] } = data;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/customers" className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">{customer.name}</h1>
            <Badge status={customer.status} />
          </div>
          <p className="text-xs text-slate-500">
            {customer.company ? `${customer.company} · ` : ''}{customer.email || 'No email'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <StatCard title="Total Sales Orders" value={metrics.totalOrders ?? 0} icon={ShoppingCart} accent="navy" />
        <StatCard title="Total Order Value" value={`$${Number(metrics.totalSpent || 0).toLocaleString()}`} icon={DollarSign} accent="emerald" />
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-3">Sales Order History</h2>
        {recentOrders.length === 0 ? (
          <p className="text-sm text-slate-400">No sales orders recorded for this customer yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            {recentOrders.map((so) => (
              <div key={so._id} className="py-2.5 flex items-center justify-between">
                <div>
                  <p className="font-mono text-xs font-semibold">{so.orderNumber}</p>
                  <p className="text-xs text-slate-500">{so.warehouseId?.code} · ${so.totalAmount?.toLocaleString()}</p>
                </div>
                <Badge status={so.status} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
