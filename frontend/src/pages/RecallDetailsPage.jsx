import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { Badge, LoadingState, ErrorState } from '../components/ui';

export function RecallDetailsPage() {
  const { id } = useParams();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['recall', id],
    queryFn: () => api.get(`/recalls/${id}`).then((r) => r.data.data),
  });

  if (isLoading) return <LoadingState message="Loading recall investigation..." rows={6} />;
  if (isError) return <ErrorState message={getErrorMessage(error)} onRetry={refetch} />;

  const { recall, movements = [], purchaseOrder, salesOrders = [] } = data;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/recalls" className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold font-mono text-slate-900 dark:text-slate-100">{recall.recallNumber}</h1>
            <Badge status={recall.severity} />
            <Badge status={recall.status} />
          </div>
          <p className="text-sm text-slate-500">
            {recall.productId?.name} · Batch {recall.batchId?.batchNumber}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Quarantined Qty</p>
          <p className="text-xl font-bold text-rose-600 mt-1">{recall.quarantinedQty}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Dispatched Qty</p>
          <p className="text-xl font-bold text-amber-600 mt-1">{recall.dispatchedQty}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Origin Supplier &amp; PO</p>
          <p className="font-semibold text-sm mt-1">
            {recall.batchId?.supplierId?.name || 'Direct'} {purchaseOrder ? `(${purchaseOrder.orderNumber})` : ''}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Warehouse</p>
          <p className="font-semibold text-sm mt-1">{recall.batchId?.warehouseId?.name}</p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-2">Recall Reason</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">{recall.reason}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-3">Affected Sales Orders</h2>
          {salesOrders.length === 0 ? (
            <p className="text-sm text-slate-400">No downstream customer dispatches recorded for this batch.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {salesOrders.map((so) => (
                <div key={so._id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <p className="font-mono text-xs font-semibold">{so.orderNumber}</p>
                    <p className="text-xs text-slate-500">{so.customerId?.name} ({so.customerId?.email || 'No email'})</p>
                  </div>
                  <Badge status={so.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-3">Batch Movement History</h2>
          {movements.length === 0 ? (
            <p className="text-sm text-slate-400">No movements recorded.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {movements.map((m) => (
                <div key={m._id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold">{m.warehouseId?.code}</p>
                    <p className="text-xs text-slate-500">{new Date(m.createdAt).toLocaleString()}</p>
                  </div>
                  <Badge status={m.type} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
