import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, QrCode, Edit2, Globe, Archive, Eye } from 'lucide-react';
import { Badge } from '../ui';
import { formatCurrency, resolveProductImage } from '../../utils/formatters';

const STOCK_BADGE = {
  IN_STOCK: {
    label: 'In Stock',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  },
  LOW_STOCK: {
    label: 'Low Stock',
    className: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  },
  OUT_OF_STOCK: {
    label: 'Out of Stock',
    className: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
  },
};

export function ProductCard({
  product,
  currency = 'USD',
  canWrite = false,
  canPublish = false,
  canViewCost = false,
  onEdit,
  onArchive,
  onQr,
  onTogglePublish,
  onToggleStatus,
}) {
  const [imgError, setImgError] = useState(false);
  const stockStatus = product.stockStatus || 'OUT_OF_STOCK';
  const stockBadge = STOCK_BADGE[stockStatus] || STOCK_BADGE.OUT_OF_STOCK;
  const categoryLabel = product.categoryId?.name || product.category || 'General';
  const availableQty = product.availableQty ?? 0;

  const imageSrc = resolveProductImage(product);

  return (
    <article
      data-testid={`product-card-${product.sku}`}
      className="group bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden hover:border-teal-500/70 hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200 flex flex-col"
    >
      <Link
        to={`/products/${product._id}`}
        className="relative aspect-[4/3] bg-slate-100 dark:bg-slate-800/70 flex items-center justify-center overflow-hidden"
      >
        {imageSrc && !imgError ? (
          <img
            src={imageSrc}
            alt={product.name}
            onError={() => setImgError(true)}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
        ) : (
          <div className="flex flex-col items-center gap-1.5 text-slate-300 dark:text-slate-600">
            <Package className="w-10 h-10" />
            <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">No Image</span>
          </div>
        )}

        <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
          <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${stockBadge.className}`}>
            {stockBadge.label}
          </span>
        </div>

        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
              product.isPublished
                ? 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800'
                : 'bg-white/90 text-slate-600 border-slate-200 dark:bg-slate-900/90 dark:text-slate-400 dark:border-slate-700'
            }`}
          >
            {product.isPublished ? 'Published' : 'Unpublished'}
          </span>
        </div>
      </Link>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-teal-600 dark:text-teal-400 truncate">
              {categoryLabel}
              {product.brand ? ` · ${product.brand}` : ''}
            </span>
            {canWrite && !product.isArchived && onToggleStatus ? (
              <button
                type="button"
                onClick={() => onToggleStatus(product)}
                title="Click to toggle ACTIVE / INACTIVE"
                className="shrink-0 hover:opacity-80 transition-opacity"
              >
                <Badge status={product.status || 'ACTIVE'} />
              </button>
            ) : (
              <Badge status={product.status || (product.isArchived ? 'ARCHIVED' : 'ACTIVE')} />
            )}
          </div>

          <Link
            to={`/products/${product._id}`}
            className="block font-semibold text-sm text-slate-900 dark:text-slate-100 hover:text-teal-600 dark:hover:text-teal-400 line-clamp-2"
          >
            {product.name}
          </Link>

          <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
            SKU: {product.sku}
          </p>
        </div>

        <div className="space-y-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <p className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {formatCurrency(product.sellingPrice, currency)}
              </p>
              {canViewCost && product.unitCost !== undefined && (
                <p className="text-[11px] text-slate-400">
                  Cost: {formatCurrency(product.unitCost, currency)}
                </p>
              )}
            </div>
            <div className="text-right">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {availableQty} {product.unitOfMeasure || 'UNIT'}
              </p>
              <p className="text-[11px] text-slate-400">Available</p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-1.5 pt-1">
            <Link
              to={`/products/${product._id}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-teal-50 hover:text-teal-700 dark:hover:bg-teal-950/40 dark:hover:text-teal-300 transition-colors"
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              View Details
            </Link>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => onQr?.(product._id)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-navy-900 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="QR Code"
                aria-label={`QR Code for ${product.name}`}
              >
                <QrCode className="w-4 h-4" />
              </button>

              {canPublish && !product.isArchived && (
                <button
                  type="button"
                  onClick={() => onTogglePublish?.(product)}
                  className={`p-1.5 rounded-lg ${
                    product.isPublished
                      ? 'text-teal-600 bg-teal-50 hover:bg-teal-100 dark:bg-teal-950/40'
                      : 'text-slate-400 hover:text-teal-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                  title={product.isPublished ? 'Published (click to unpublish)' : 'Hidden (click to publish)'}
                  aria-label={product.isPublished ? `Unpublish ${product.name}` : `Publish ${product.name}`}
                >
                  <Globe className="w-4 h-4" />
                </button>
              )}

              {canWrite && (
                <>
                  <button
                    type="button"
                    onClick={() => onEdit?.(product)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-teal-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                    title="Edit"
                    aria-label={`Edit ${product.name}`}
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  {!product.isArchived && (
                    <button
                      type="button"
                      onClick={() => onArchive?.(product)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      title="Archive"
                      aria-label={`Archive ${product.name}`}
                    >
                      <Archive className="w-4 h-4" />
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
