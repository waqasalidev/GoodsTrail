import { useState, lazy, Suspense } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { ArrowLeft, Package, Store, Box, Image as ImageIcon, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { formatCurrency, resolveImageUrl, resolveProductImage } from '../../utils/formatters';
import { ThemeToggle } from '../../layouts/components/ThemeToggle';

const Product3DViewer = lazy(() =>
  import('../../components/products/Product3DViewer').then((m) => ({ default: m.Product3DViewer }))
);

const apiBase = import.meta.env.VITE_API_URL || '/api/v1';

const AVAILABILITY_BADGE = {
  IN_STOCK: { label: 'In Stock', dot: 'bg-emerald-500', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  LOW_STOCK: { label: 'Low Stock', dot: 'bg-amber-500', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  OUT_OF_STOCK: { label: 'Out of Stock', dot: 'bg-rose-500', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export function StorefrontProductPage() {
  const { organizationSlug, productId } = useParams();
  const [imgError, setImgError] = useState(false);
  const [view3D, setView3D] = useState(false);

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
      <div className="min-h-screen bg-[#F3F7FC] dark:bg-slate-950 p-6">
        <div className="max-w-6xl mx-auto h-[460px] bg-white dark:bg-slate-900 rounded-3xl border border-[#E5EDF5] dark:border-slate-800 animate-pulse" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="min-h-screen bg-[#F3F7FC] dark:bg-slate-950 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-3xl border border-[#E5EDF5] dark:border-slate-800 p-8 text-center space-y-3">
          <h1 className="text-xl font-bold text-[#10213F] dark:text-slate-100">Product Not Available</h1>
          <p className="text-sm text-slate-500">
            {error?.response?.data?.message || 'This product is no longer published.'}
          </p>
          <Link
            to={`/store/${organizationSlug}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#079FAD] hover:underline"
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
  const imgSrc = resolveProductImage(product);

  return (
    <div className="min-h-screen bg-[#F3F7FC] dark:bg-slate-950 text-[#10213F] dark:text-slate-100 flex flex-col">
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-[#E5EDF5] dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link
            to={`/store/${organizationSlug}`}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#10213F] dark:text-slate-100 hover:text-[#079FAD] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to {store?.name}
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F3F7FC] dark:bg-slate-800 border border-[#E5EDF5] dark:border-slate-700 text-xs font-semibold text-[#10213F] dark:text-slate-200">
              <Store className="w-3.5 h-3.5 text-[#079FAD]" />
              <span>{store?.name}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto py-8 px-4 sm:px-6 space-y-12">
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-[#E5EDF5] dark:border-slate-800 shadow-xs overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Media Stage */}
          <div className="lg:col-span-6 relative bg-gradient-to-b from-slate-50 to-slate-100/90 dark:from-slate-800/70 dark:to-slate-900 flex flex-col justify-between p-6 border-b lg:border-b-0 lg:border-r border-[#E5EDF5] dark:border-slate-800 min-h-[340px] sm:min-h-[420px]">
            <div className="flex items-center justify-between gap-2 z-10">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${badge.cls}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                {badge.label}
                {product.availableQty !== undefined ? ` (${product.availableQty} available)` : ''}
              </span>

              {imgSrc && (
                <div className="inline-flex rounded-xl bg-white dark:bg-slate-800 border border-[#E5EDF5] dark:border-slate-700 p-1 shadow-xs">
                  <button
                    type="button"
                    onClick={() => setView3D(false)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      !view3D ? 'bg-[#0B1B31] dark:bg-slate-950 text-white' : 'text-slate-600 dark:text-slate-300 hover:text-[#10213F] dark:hover:text-white'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5" /> Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => setView3D(true)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      view3D ? 'bg-[#079FAD] text-white' : 'text-slate-600 dark:text-slate-300 hover:text-[#10213F] dark:hover:text-white'
                    }`}
                  >
                    <Box className="w-3.5 h-3.5" /> 3D View
                  </button>
                </div>
              )}
            </div>

            <div className="flex-1 flex items-center justify-center my-4">
              {view3D && imgSrc ? (
                <div className="w-full rounded-2xl overflow-hidden bg-gradient-to-br from-[#1d4b6f] to-[#0f2c44] p-2">
                  <Suspense fallback={<div className="h-[248px] flex items-center justify-center text-xs text-sky-100">Loading 3D...</div>}>
                    <Product3DViewer product={product} imageUrl={imgSrc} fallbackImage={imgSrc} />
                  </Suspense>
                </div>
              ) : imgSrc && !imgError ? (
                <img
                  src={imgSrc}
                  alt={product.name}
                  onError={() => setImgError(true)}
                  className="w-full max-h-[340px] object-contain"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-slate-300 py-12">
                  <Package className="w-16 h-16" />
                  <span className="text-xs text-slate-400">No product image</span>
                </div>
              )}
            </div>
          </div>

          {/* Product Details */}
          <div className="lg:col-span-6 p-6 sm:p-9 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-[#F3F7FC] dark:bg-slate-800 text-xs font-semibold text-[#079FAD] dark:text-[#16B8B0] uppercase tracking-wider">
                  {product.category}
                </span>
                {product.brand && (
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {product.brand}
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#10213F] dark:text-slate-100 tracking-tight leading-snug">
                {product.name}
              </h1>

              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                SKU: {product.sku}
                {product.brand ? ` · Brand: ${product.brand}` : ''}
              </p>

              <div className="pt-2 pb-1">
                <p className="text-3xl sm:text-4xl font-extrabold text-[#10213F] dark:text-slate-100 tracking-tight">
                  {formatCurrency(product.sellingPrice, currency)}{' '}
                  <span className="text-sm font-medium text-slate-500 dark:text-slate-400">/ {product.unitOfMeasure}</span>
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  Product Description
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {product.description || 'No description provided for this item.'}
                </p>
              </div>
            </div>

            <div className="pt-5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[#F3F7FC] dark:bg-slate-800/70 border border-[#E5EDF5] dark:border-slate-700">
                <p className="text-slate-400">Unit of Measure</p>
                <p className="font-semibold text-[#10213F] dark:text-slate-100 mt-0.5">{product.unitOfMeasure}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#F3F7FC] dark:bg-slate-800/70 border border-[#E5EDF5] dark:border-slate-700">
                <p className="text-slate-400">Catalog Status</p>
                <p className="font-semibold text-[#10213F] dark:text-slate-100 mt-0.5 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#079FAD]" /> Verified Listing
                </p>
              </div>
            </div>
          </div>
        </div>

        {relatedProducts.length > 0 && (
          <section className="space-y-4">
            <h2 className="text-lg font-bold text-[#10213F] dark:text-slate-100">More from {store?.name}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {relatedProducts.map((rp) => {
                const rpBadge = AVAILABILITY_BADGE[rp.availabilityStatus] || AVAILABILITY_BADGE.OUT_OF_STOCK;
                return (
                  <Link
                    key={rp.id}
                    to={`/store/${organizationSlug}/product/${rp.id}`}
                    className="group bg-white dark:bg-slate-900 rounded-2xl border border-[#E5EDF5] dark:border-slate-800 overflow-hidden hover:border-[#079FAD] hover:shadow-md transition-all flex flex-col"
                  >
                    <div className="aspect-[4/3] bg-gradient-to-b from-slate-50 to-slate-100/80 dark:from-slate-800/70 dark:to-slate-900 flex items-center justify-center overflow-hidden p-3">
                      {rp.imageUrl ? (
                        <img
                          src={resolveImageUrl(rp.imageUrl)}
                          alt={rp.name}
                          onError={(e) => { e.currentTarget.style.display = 'none'; }}
                          className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <Package className="w-8 h-8 text-slate-300 dark:text-slate-600" />
                      )}
                    </div>
                    <div className="p-4 space-y-1.5">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border ${rpBadge.cls}`}>
                        {rpBadge.label}
                      </span>
                      <h3 className="font-bold text-sm text-[#10213F] dark:text-slate-100 line-clamp-1 group-hover:text-[#079FAD]">
                        {rp.name}
                      </h3>
                      <p className="text-sm font-extrabold text-[#10213F] dark:text-slate-100">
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

      <footer className="border-t border-[#E5EDF5] dark:border-slate-800 bg-white dark:bg-slate-900 py-5">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#079FAD]" />
            {store?.name}
          </span>
          <span>Powered by GoodsTrail</span>
        </div>
      </footer>
    </div>
  );
}
