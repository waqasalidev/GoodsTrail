import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Package } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { useOrgCurrency } from '../../hooks/useOrgCurrency';
import { formatCurrency, resolveImageUrl } from '../../utils/formatters';
import { Badge, LoadingState, ErrorState } from '../../components/ui';

const STOCK_BADGE = {
  IN_STOCK: {
    label: 'In Stock',
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  },
  LOW_STOCK: {
    label: 'Low Stock',
    cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  },
  OUT_OF_STOCK: {
    label: 'Out of Stock',
    cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
  },
};

export function EmployeeProductDetailsPage() {
  const { id } = useParams();
  const currency = useOrgCurrency();
  const [imgError, setImgError] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['employee', 'product', id],
    queryFn: () => api.get(`/employee/products/${id}`).then((r) => r.data.data),
  });

  if (isLoading) return <LoadingState message="Loading product details..." rows={6} />;
  if (isError) return <ErrorState message={getErrorMessage(error)} onRetry={refetch} />;

  const { product, warehouseStock = [], batches = [], recentMovements = [] } = data;
  const stockBadge = STOCK_BADGE[product.stockStatus] || STOCK_BADGE.OUT_OF_STOCK;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          to="/employee/products"
          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Back to product catalogue"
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
          </div>
          <p className="text-xs font-mono text-slate-500 mt-0.5">
            SKU: {product.sku}
            {product.barcode ? ` · Barcode: ${product.barcode}` : ''}
            {product.brand ? ` · Brand: ${product.brand}` : ''}
          </p>
        </div>
      </div>

      {/* Product Hero */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden grid grid-cols-1 md:grid-cols-3">
        <div className="bg-slate-100 dark:bg-slate-800/70 flex items-center justify-center min-h-56">
          {product.imageUrl && !imgError ? (
            <img
              src={resolveImageUrl(product.imageUrl)}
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
              {product.category || 'General'}
              {product.brand ? ` · ${product.brand}` : ''}
            </p>
            <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              {formatCurrency(product.sellingPrice, currency)}
              <span className="text-xs font-normal text-slate-500 ml-1">/ {product.unitOfMeasure}</span>
            </p>
            {product.description ? (
              <p className="text-sm text-slate-600 dark:text-slate-300 pt-1">{product.description}</p>
            ) : (
              <p className="text-sm text-slate-400 italic pt-1">No description provided.</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div>
              <p className="text-xs text-slate-500">Available Stock</p>
              <p className="font-semibold text-sm mt-0.5 text-teal-600">
                {product.availableQty ?? 0} {product.unitOfMeasure}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Reorder Threshold</p>
              <p className="font-semibold text-sm mt-0.5">
                {product.reorderLevel ?? product.minStockLevel ?? 0} {product.unitOfMeasure}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Warehouse Availability */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
        <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-3">
          Warehouse Availability
        </h2>
        {warehouseStock.length === 0 ? (
          <p className="text-sm text-slate-400">No warehouse stock records available.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 uppercase">
                  <th className="py-2">Warehouse</th>
                  <th className="py-2">Available</th>
                  <th className="py-2">Reserved</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {warehouseStock.map((ws) => {
                  const wsBadge = STOCK_BADGE[ws.stockStatus] || STOCK_BADGE.OUT_OF_STOCK;
                  return (
                    <tr key={ws._id}>
                      <td className="py-2.5 font-medium">
                        {ws.warehouseName} ({ws.warehouseCode})
                      </td>
                      <td className="py-2.5 font-semibold text-teal-600">{ws.availableQty}</td>
                      <td className="py-2.5">{ws.reservedQty ?? 0}</td>
                      <td className="py-2.5">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${wsBadge.cls}`}>
                          {wsBadge.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Active Batches & Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-3">
            Active Batches & Expiry
          </h2>
          {batches.length === 0 ? (
            <p className="text-sm text-slate-400">No active batches recorded.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {batches.map((b) => (
                <div key={b._id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {b.batchNumber}
                    </p>
                    <p className="text-xs text-slate-500">
                      {b.warehouseId?.code || 'WH'} · {b.availableQuantity} avail · Exp:{' '}
                      {b.expiryDate ? new Date(b.expiryDate).toLocaleDateString() : 'N/A'}
                    </p>
                  </div>
                  <Badge status={b.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100 mb-3">
            Recent Stock Transactions
          </h2>
          {recentMovements.length === 0 ? (
            <p className="text-sm text-slate-400">No recent stock movements.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {recentMovements.map((m) => (
                <div key={m._id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-medium text-xs text-slate-800 dark:text-slate-200">
                      {m.movementType} · {m.warehouseId?.code || 'WH'}
                    </p>
                    <p className="text-xs text-slate-500">
                      {new Date(m.createdAt).toLocaleString()}
                      {m.performedBy?.name ? ` · ${m.performedBy.name}` : ''}
                    </p>
                  </div>
                  <span className="font-semibold text-xs text-slate-700 dark:text-slate-200">
                    {m.quantity}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
