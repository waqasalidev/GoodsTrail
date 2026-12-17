import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, QrCode, GitBranch } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { Badge, Button, QrModal, LoadingState, ErrorState } from '../components/ui';

export function BatchDetailsPage() {
  const { id } = useParams();
  const [qrData, setQrData] = useState(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['batch-timeline', id],
    queryFn: () => api.get(`/batches/${id}/timeline`).then((r) => r.data.data),
  });

  if (isLoading) return <LoadingState message="Loading batch details & timeline..." rows={6} />;
  if (isError) return <ErrorState message={getErrorMessage(error)} onRetry={refetch} />;

  const { batch, supplier, purchaseOrder, customerDispatches = [], timeline = [] } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/batches" className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold font-mono text-slate-900 dark:text-slate-100">{batch.batchNumber}</h1>
              <Badge status={batch.effectiveStatus || batch.status} />
            </div>
            <p className="text-sm text-slate-500">
              {batch.productId?.name} ({batch.productId?.sku})
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link to={`/traceability?batchId=${batch._id}`}>
            <Button variant="accent" size="sm">
              <GitBranch className="w-4 h-4" />
              Traceability View
            </Button>
          </Link>
          <Button
            variant="primary"
            size="sm"
            onClick={() => api.get(`/batches/${id}/qr`).then((r) => setQrData(r.data.data))}
          >
            <QrCode className="w-4 h-4" />
            QR Code
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Warehouse</p>
          <p className="font-semibold mt-1">{batch.warehouseId?.name}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Available / Reserved / Initial</p>
          <p className="font-semibold mt-1">
            {batch.availableQuantity} / {batch.reservedQuantity || 0} / {batch.initialQuantity}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Supplier &amp; PO</p>
          <p className="font-semibold mt-1">
            {supplier?.name || 'Direct'} {purchaseOrder ? `(${purchaseOrder.orderNumber})` : ''}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Expiry Date</p>
          <p className="font-semibold mt-1">
            {batch.expiryDate ? new Date(batch.expiryDate).toLocaleDateString() : 'N/A'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-4">Batch Timeline</h2>
          <div className="relative pl-5 border-l-2 border-slate-200 dark:border-slate-700 space-y-4">
            {timeline.map((ev, i) => (
              <div key={i} className="relative">
                <span className="absolute -left-[25px] top-1 w-3 h-3 rounded-full bg-teal-500" />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">{ev.title}</span>
                  <span className="text-[11px] text-slate-400">{new Date(ev.timestamp).toLocaleString()}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-3">Related Sales Orders</h2>
          {customerDispatches.length === 0 ? (
            <p className="text-sm text-slate-400">No sales dispatches from this batch yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {customerDispatches.map((cd, i) => (
                <div key={i} className="py-2.5 flex items-center justify-between">
                  <div>
                    <p className="font-mono text-xs font-semibold">{cd.orderNumber}</p>
                    <p className="text-xs text-slate-500">{cd.customer?.name} · {cd.quantity} units</p>
                  </div>
                  <Badge status={cd.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <QrModal open={Boolean(qrData)} onClose={() => setQrData(null)} title={batch.batchNumber} qrData={qrData} />
    </div>
  );
}
