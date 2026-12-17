import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, QrCode } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { Badge, Button, QrModal, LoadingState, ErrorState } from '../components/ui';

export function ProductDetailsPage() {
  const { id } = useParams();
  const [qrData, setQrData] = useState(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['product', id],
    queryFn: () => api.get(`/products/${id}`).then((r) => r.data.data),
  });

  if (isLoading) return <LoadingState message="Loading product details..." rows={6} />;
  if (isError) return <ErrorState message={getErrorMessage(error)} onRetry={refetch} />;

  const { product, inventory = [], batches = [], recentMovements = [] } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/products"
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">{product.name}</h1>
              <Badge status={product.status || 'ACTIVE'} />
            </div>
            <p className="text-xs font-mono text-slate-500">
              SKU: {product.sku}
              {product.barcode ? ` · Barcode: ${product.barcode}` : ''}
              {product.brand ? ` · Brand: ${product.brand}` : ''}
            </p>
          </div>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={() => api.get(`/products/${id}/qr`).then((r) => setQrData(r.data.data))}
        >
          <QrCode className="w-4 h-4" />
          Show QR
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Category</p>
          <p className="font-semibold mt-1">{product.categoryId?.name || product.category || 'General'}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Unit Cost / Selling Price</p>
          <p className="font-semibold mt-1">${product.unitCost} / ${product.sellingPrice}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Reorder Level</p>
          <p className="font-semibold mt-1">
            {product.reorderLevel ?? product.minStockLevel} {product.unitOfMeasure}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
          <p className="text-xs text-slate-500">Created</p>
          <p className="font-semibold mt-1 text-sm">
            {new Date(product.createdAt).toLocaleDateString()}
            {product.createdBy?.name ? ` · ${product.createdBy.name}` : ''}
          </p>
        </div>
      </div>

      {/* Warehouse Stock Summary */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-3">
          Warehouse Stock Summary
        </h2>
        {inventory.length === 0 ? (
          <p className="text-sm text-slate-400">No inventory recorded for this product yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 uppercase">
                  <th className="py-2">Warehouse</th>
                  <th className="py-2">On Hand</th>
                  <th className="py-2">Reserved</th>
                  <th className="py-2">Available</th>
                  <th className="py-2">Quarantined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {inventory.map((inv) => (
                  <tr key={inv._id}>
                    <td className="py-2.5 font-medium">
                      {inv.warehouseId?.name} ({inv.warehouseId?.code})
                    </td>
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

      {/* Related Batches & Recent Movements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-3">
            Related Batches
          </h2>
          {batches.length === 0 ? (
            <p className="text-sm text-slate-400">No batches recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {batches.map((b) => (
                <div key={b._id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <Link to={`/batches/${b._id}`} className="font-mono text-xs font-semibold text-teal-600 hover:underline">
                      {b.batchNumber}
                    </Link>
                    <p className="text-xs text-slate-500">{b.warehouseId?.code} · {b.availableQuantity} avail</p>
                  </div>
                  <Badge status={b.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-3">
            Recent Stock Movements
          </h2>
          {recentMovements.length === 0 ? (
            <p className="text-sm text-slate-400">No stock movements recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {recentMovements.map((m) => (
                <div key={m._id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold">{m.warehouseId?.code} · {m.batchId?.batchNumber || '—'}</p>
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
      </div>

      <QrModal open={Boolean(qrData)} onClose={() => setQrData(null)} title={product.name} qrData={qrData} />
    </div>
  );
}
