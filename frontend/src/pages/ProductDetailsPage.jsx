import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, QrCode, Package } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useOrgCurrency } from '../hooks/useOrgCurrency';
import { formatCurrency, resolveProductImage } from '../utils/formatters';
import { Badge, Button, QrModal, LoadingState, ErrorState } from '../components/ui';

export function ProductDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const currency = useOrgCurrency();
  const canViewCost = user?.role !== 'EMPLOYEE';
  const [qrData, setQrData] = useState(null);
  const [imgError, setImgError] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['product', id],
    queryFn: () => api.get(`/products/${id}`).then((r) => r.data.data),
  });

  if (isLoading) return <LoadingState message="Loading product details..." rows={6} />;
  if (isError) return <ErrorState message={getErrorMessage(error)} onRetry={refetch} />;

  const { product, inventory = [], batches = [], recentMovements = [] } = data;
  const totalAvailable = inventory.reduce((sum, inv) => sum + (inv.availableQty || 0), 0);
  const minLevel = product.reorderLevel ?? product.minStockLevel ?? 0;
  const stockBadge =
    totalAvailable <= 0
      ? { label: 'Out of Stock', cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800' }
      : totalAvailable <= minLevel
      ? { label: 'Low Stock', cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800' }
      : { label: 'In Stock', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800' };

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
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">{product.name}</h1>
              <Badge status={product.status || 'ACTIVE'} />
              <span className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${stockBadge.cls}`}>
                {stockBadge.label}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-xs font-semibold border ${
                  product.isPublished
                    ? 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800'
                    : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                }`}
              >
                {product.isPublished ? 'Published' : 'Unpublished'}
              </span>
            </div>
            <p className="text-xs font-mono text-slate-500 mt-0.5">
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

      {/* Product Image & Marketplace Overview */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden grid grid-cols-1 md:grid-cols-3">
        <div className="bg-slate-100 dark:bg-slate-800/70 flex items-center justify-center min-h-56 md:min-h-64">
          {resolveProductImage(product) && !imgError ? (
            <img
              src={resolveProductImage(product)}
              alt={product.name}
              onError={() => setImgError(true)}
              className="w-full h-full max-h-72 object-cover"
            />
          ) : (
            <div className="flex flex-col items-center gap-2 text-slate-300 dark:text-slate-600 py-8">
              <Package className="w-14 h-14" />
              <span className="text-xs text-slate-400">No product image</span>
            </div>
          )}
        </div>

        <div className="md:col-span-2 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-600 dark:text-teal-400">
              {product.categoryId?.name || product.category || 'General'}
              {product.brand ? ` · ${product.brand}` : ''}
            </p>
            <div className="flex flex-wrap items-baseline gap-4">
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                {formatCurrency(product.sellingPrice, currency)}
                <span className="text-xs font-normal text-slate-500 ml-1">/ {product.unitOfMeasure}</span>
              </p>
              {canViewCost && product.unitCost !== undefined && (
                <p className="text-xs text-slate-500">
                  Unit Cost: <span className="font-semibold text-slate-700 dark:text-slate-300">{formatCurrency(product.unitCost, currency)}</span>
                </p>
              )}
            </div>
            {product.description ? (
              <p className="text-sm text-slate-600 dark:text-slate-300 pt-1">{product.description}</p>
            ) : (
              <p className="text-sm text-slate-400 italic pt-1">No description provided.</p>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div>
              <p className="text-xs text-slate-500">Available Stock</p>
              <p className="font-semibold text-sm mt-0.5 text-teal-600">
                {totalAvailable} {product.unitOfMeasure}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Reorder Level</p>
              <p className="font-semibold text-sm mt-0.5">
                {minLevel} {product.unitOfMeasure}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Created</p>
              <p className="font-semibold text-sm mt-0.5">
                {new Date(product.createdAt).toLocaleDateString()}
                {product.createdBy?.name ? ` · ${product.createdBy.name}` : ''}
              </p>
            </div>
          </div>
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
