import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { ArrowLeft, Package, Store } from 'lucide-react';
import { formatCurrency, resolveImageUrl } from '../../utils/formatters';

const apiBase = import.meta.env.VITE_API_URL || '/api/v1';

const AVAILABILITY_BADGE = {
  IN_STOCK: { label: 'In Stock', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  LOW_STOCK: { label: 'Low Stock', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  OUT_OF_STOCK: { label: 'Out of Stock', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export function StorefrontProductPage() {
  const { organizationSlug, productId } = useParams();
  const [imgError, setImgError] = useState(false);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['public-store-product', organizationSlug, productId],
    queryFn: async () => {
      const res = await axios.get(`${apiBase}/public/store/${organizationSlug}/products/${productId}`);
      return res.data.data;
    },
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 p-6">
        <div className="max-w-5xl mx-auto h-96 bg-white rounded-2xl border border-slate-200 animate-pulse" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
          <h1 className="text-xl font-bold text-slate-900">Product Not Available</h1>
          <p className="text-sm text-slate-500">
            {error?.response?.data?.message || 'This product is no longer published.'}
          </p>
          <Link
            to={`/store/${organizationSlug}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-600 hover:underline"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Storefront
          </Link>
        </div>
      </div>
    );
  }

  const { store, product, relatedProducts = [] } = data;
  const currency = store?.currency || 'USD';
  const badge = AVAILABILITY_BADGE[product.availabilityStatus] || AVAILABILITY_BADGE.OUT_OF_STOCK;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-navy-950 text-white border-b border-navy-800">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between gap-4">
          <Link
            to={`/store/${organizationSlug}`}
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-200 hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to {store?.name}
          </Link>
          <div className="flex items-center gap-2 text-xs text-teal-400 font-semibold">
            <Store className="w-4 h-4" />
            <span>{store?.name}</span>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto py-8 px-4 space-y-10">
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden grid grid-cols-1 md:grid-cols-2">
          <div className="bg-slate-100 flex items-center justify-center min-h-72 md:min-h-96">
            {product.imageUrl && !imgError ? (
              <img
                src={resolveImageUrl(product.imageUrl)}
                alt={product.name}
                onError={() => setImgError(true)}
                className="w-full h-full max-h-[420px] object-cover"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-slate-300 py-12">
                <Package className="w-16 h-16" />
                <span className="text-xs text-slate-400">No product image</span>
              </div>
            )}
          </div>

          <div className="p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-teal-700 uppercase tracking-wide">
                  {product.category}
                  {product.brand ? ` · ${product.brand}` : ''}
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badge.cls}`}>
                  {badge.label}
                  {product.availableQty !== undefined ? ` (${product.availableQty} available)` : ''}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{product.name}</h1>

              <p className="text-xs text-slate-500 font-mono">
                SKU: {product.sku}
                {product.brand ? ` · Brand: ${product.brand}` : ''}
              </p>

              <p className="text-3xl font-bold text-slate-900 pt-2">
                {formatCurrency(product.sellingPrice, currency)}{' '}
                <span className="text-xs font-normal text-slate-500">/ {product.unitOfMeasure}</span>
              </p>

              <div className="pt-4 border-t border-slate-100">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Product Description
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {product.description || 'No description provided for this item.'}
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 text-xs text-slate-500">
              Unit of Measure: <span className="font-semibold text-slate-700">{product.unitOfMeasure}</span>
            </div>
          </div>
        </div>

        {relatedProducts.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900">More from {store?.name}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {relatedProducts.map((rp) => {
                const rpBadge = AVAILABILITY_BADGE[rp.availabilityStatus] || AVAILABILITY_BADGE.OUT_OF_STOCK;
                return (
                  <Link
                    key={rp.id}
                    to={`/store/${organizationSlug}/product/${rp.id}`}
                    className="bg-white rounded-xl border border-slate-200 overflow-hidden hover:border-teal-500 transition-colors flex flex-col"
                  >
                    <div className="aspect-[4/3] bg-slate-100 flex items-center justify-center overflow-hidden">
                      {rp.imageUrl ? (
                        <img
                          src={resolveImageUrl(rp.imageUrl)}
                          alt={rp.name}
                          onError={(e) => { e.currentTarget.style.display = 'none'; }}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Package className="w-8 h-8 text-slate-300" />
                      )}
                    </div>
                    <div className="p-3.5 space-y-1.5">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border ${rpBadge.cls}`}>
                        {rpBadge.label}
                      </span>
                      <h3 className="font-semibold text-sm text-slate-900 line-clamp-1">{rp.name}</h3>
                      <p className="text-sm font-bold text-slate-900">
                        {formatCurrency(rp.sellingPrice, currency)}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
