import { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import {
  Search,
  Store,
  Package,
  AlertCircle,
  X,
  ArrowRight,
  SlidersHorizontal,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { formatCurrency, resolveImageUrl, resolveProductImage } from '../../utils/formatters';
import { ThemeToggle } from '../../layouts/components/ThemeToggle';

const apiBase = import.meta.env.VITE_API_URL || '/api/v1';

const AVAILABILITY_BADGE = {
  IN_STOCK: {
    label: 'In Stock',
    dot: 'bg-emerald-500',
    cls: 'bg-emerald-50/95 text-emerald-700 border-emerald-200 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-800',
  },
  LOW_STOCK: {
    label: 'Low Stock',
    dot: 'bg-amber-500',
    cls: 'bg-amber-50/95 text-amber-700 border-amber-200 dark:bg-amber-950/80 dark:text-amber-300 dark:border-amber-800',
  },
  OUT_OF_STOCK: {
    label: 'Out of Stock',
    dot: 'bg-rose-500',
    cls: 'bg-rose-50/95 text-rose-700 border-rose-200 dark:bg-rose-950/80 dark:text-rose-300 dark:border-rose-800',
  },
};

function StorefrontCard({ product, organizationSlug, currency }) {
  const [imgError, setImgError] = useState(false);
  const badge = AVAILABILITY_BADGE[product.availabilityStatus] || AVAILABILITY_BADGE.OUT_OF_STOCK;
  const imgSrc = resolveProductImage(product);

  return (
    <Link
      to={`/store/${organizationSlug}/product/${product.id}`}
      data-testid={`storefront-card-${product.sku}`}
      className="group bg-white dark:bg-slate-900 rounded-2xl border border-[#E5EDF5] dark:border-slate-800 overflow-hidden hover:border-[#079FAD] dark:hover:border-[#16B8B0] hover:-translate-y-1 hover:shadow-xl hover:shadow-slate-900/5 transition-all duration-200 flex flex-col"
    >
      <div className="relative aspect-[4/3] bg-gradient-to-b from-slate-50 to-slate-100/80 dark:from-slate-800/70 dark:to-slate-900 flex items-center justify-center overflow-hidden p-4 border-b border-slate-100 dark:border-slate-800">
        {imgSrc && !imgError ? (
          <img
            src={imgSrc}
            alt={product.name}
            onError={() => setImgError(true)}
            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="flex flex-col items-center gap-1.5 text-slate-300 dark:text-slate-600">
            <Package className="w-11 h-11" />
            <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">No Image</span>
          </div>
        )}

        <span
          className={`absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border backdrop-blur-xs shadow-xs ${badge.cls}`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
          {badge.label}
          {product.availableQty !== undefined ? ` · ${product.availableQty}` : ''}
        </span>
      </div>

      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold text-[#079FAD] dark:text-[#16B8B0] uppercase tracking-wider truncate">
              {product.category}
              {product.brand ? ` · ${product.brand}` : ''}
            </p>
          </div>
          <h2 className="font-bold text-[#10213F] dark:text-slate-100 text-base leading-snug line-clamp-2 group-hover:text-[#079FAD] dark:group-hover:text-[#16B8B0] transition-colors">
            {product.name}
          </h2>
          <p className="text-[11px] font-mono text-slate-400 truncate">SKU: {product.sku}</p>
          {product.description && (
            <p className="text-xs text-slate-500 dark:text-slate-400 pt-0.5 line-clamp-2 leading-relaxed">
              {product.description}
            </p>
          )}
        </div>

        <div className="pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-lg font-extrabold text-[#10213F] dark:text-slate-100 tracking-tight">
              {formatCurrency(product.sellingPrice, currency)}
            </span>
            <span className="text-[11px] text-slate-400 ml-1">/ {product.unitOfMeasure}</span>
          </div>
          <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F3F7FC] dark:bg-slate-800 text-xs font-semibold text-[#10213F] dark:text-slate-200 group-hover:bg-[#079FAD] group-hover:text-white transition-colors whitespace-nowrap shrink-0">
            View
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </span>
        </div>
      </div>
    </Link>
  );
}

export function StorefrontPage() {
  const { organizationSlug } = useParams();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [brand, setBrand] = useState('');
  const [stockStatus, setStockStatus] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortOption, setSortOption] = useState('name:asc');
  const [page, setPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [sortBy, sortOrder] = sortOption.split(':');

  const { data, isLoading, isError, error } = useQuery({
    queryKey: [
      'public-store',
      organizationSlug,
      { search, category, brand, stockStatus, minPrice, maxPrice, sortBy, sortOrder, page },
    ],
    queryFn: async () => {
      const res = await axios.get(`${apiBase}/public/store/${organizationSlug}`, {
        params: {
          page,
          limit: 12,
          sortBy,
          sortOrder,
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(category ? { category } : {}),
          ...(brand ? { brand } : {}),
          ...(stockStatus ? { stockStatus } : {}),
          ...(minPrice !== '' ? { minPrice } : {}),
          ...(maxPrice !== '' ? { maxPrice } : {}),
        },
      });
      return res.data;
    },
    retry: false,
  });

  const storeName = data?.data?.store?.name;
  useEffect(() => {
    document.title = storeName ? `${storeName} — Storefront | GoodsTrail` : 'Storefront | GoodsTrail';
  }, [storeName]);

  const hasActiveFilters = Boolean(search || category || brand || stockStatus || minPrice || maxPrice);
  const clearFilters = () => {
    setSearch('');
    setCategory('');
    setBrand('');
    setStockStatus('');
    setMinPrice('');
    setMaxPrice('');
    setPage(1);
  };

  const statusCode = error?.response?.status;
  const errCode = error?.response?.data?.code;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F3F7FC] dark:bg-slate-950 py-10 px-4">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="h-44 bg-white dark:bg-slate-900 rounded-3xl border border-[#E5EDF5] dark:border-slate-800 animate-pulse" />
          <div className="h-16 bg-white dark:bg-slate-900 rounded-2xl border border-[#E5EDF5] dark:border-slate-800 animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="h-80 bg-white dark:bg-slate-900 rounded-2xl border border-[#E5EDF5] dark:border-slate-800 animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (isError) {
    const isDisabled = statusCode === 403 || errCode === 'STOREFRONT_DISABLED';
    const isNotFound = statusCode === 404 || errCode === 'STORE_NOT_FOUND';
    return (
      <div className="min-h-screen bg-[#F3F7FC] dark:bg-slate-950 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-3xl border border-[#E5EDF5] dark:border-slate-800 shadow-sm p-8 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 mx-auto flex items-center justify-center text-slate-500 dark:text-slate-400">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-[#10213F] dark:text-slate-100">
            {isDisabled
              ? 'Storefront Unavailable'
              : isNotFound
              ? 'Storefront Not Found'
              : 'Unable to Load Storefront'}
          </h1>
          <p className="text-sm text-slate-500 leading-relaxed">
            {isDisabled
              ? 'This business has not enabled its public product catalog yet.'
              : isNotFound
              ? 'The storefront link you visited does not exist.'
              : error?.response?.data?.message || 'Please try again later.'}
          </p>
        </div>
      </div>
    );
  }

  const store = data?.data?.store;
  const products = data?.data?.products || [];
  const categories = data?.data?.categories || [];
  const brands = data?.data?.brands || [];
  const meta = data?.meta;
  const currency = store?.currency || 'USD';

  return (
    <div className="min-h-screen bg-[#F3F7FC] dark:bg-slate-950 text-[#10213F] dark:text-slate-100 flex flex-col">
      {/* Sticky Top Store Navigation */}
      <nav className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-[#E5EDF5] dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {store?.logoUrl ? (
              <img
                src={resolveImageUrl(store.logoUrl)}
                alt={store.name}
                className="w-9 h-9 rounded-xl object-cover border border-slate-200 dark:border-slate-700 bg-white p-0.5 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-xl bg-[#0B1B31] text-[#16B8B0] flex items-center justify-center shrink-0">
                <Store className="w-4 h-4" />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sm sm:text-base text-[#10213F] dark:text-slate-100 truncate">{store?.name}</span>
                <CheckCircle2 className="w-3.5 h-3.5 text-[#079FAD] shrink-0" />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block truncate">
                Official Product Catalog
              </p>
            </div>
          </div>

          <div className="hidden md:block flex-1 max-w-md">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
              <input
                aria-label="Search products"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search products, SKUs, or brands..."
                className="w-full pl-10 pr-8 py-2 bg-[#F3F7FC] dark:bg-slate-800 border border-[#E5EDF5] dark:border-slate-700 rounded-xl text-sm text-[#10213F] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#079FAD] focus:bg-white dark:focus:bg-slate-900 transition-colors"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearch('');
                    setPage(1);
                  }}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle />
            {meta && (
              <span className="px-3 py-1.5 rounded-full bg-[#F3F7FC] dark:bg-slate-800 border border-[#E5EDF5] dark:border-slate-700 text-xs font-semibold text-[#10213F] dark:text-slate-200">
                {meta.total} {meta.total === 1 ? 'Item' : 'Items'}
              </span>
            )}
          </div>
        </div>
      </nav>

      {/* Editorial Storefront Hero Banner */}
      <header className="bg-gradient-to-br from-[#0B1B31] via-[#102542] to-[#0E3148] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-11 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#079FAD]/20 border border-[#16B8B0]/30 text-[#5eead4] text-[11px] font-semibold uppercase tracking-wider">
                <Sparkles className="w-3 h-3" />
                {store?.name}
              </span>
              {store?.industry && (
                <span className="text-[11px] px-2.5 py-1 rounded-full bg-white/10 text-slate-200 font-medium">
                  {store.industry}
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight">
              {store?.storefront?.headline || `Explore ${store?.name}`}
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              {store?.storefront?.description ||
                'Browse verified products, live availability, and transparent pricing directly from our catalog.'}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 lg:w-auto shrink-0">
            <div className="px-3.5 py-3 rounded-2xl bg-white/10 border border-white/10 backdrop-blur-xs">
              <p className="text-[10px] uppercase tracking-wider text-slate-300">Catalog</p>
              <p className="text-lg sm:text-xl font-bold text-white mt-0.5">{meta?.total ?? products.length}</p>
            </div>
            <div className="px-3.5 py-3 rounded-2xl bg-white/10 border border-white/10 backdrop-blur-xs">
              <p className="text-[10px] uppercase tracking-wider text-slate-300">Categories</p>
              <p className="text-lg sm:text-xl font-bold text-white mt-0.5">{categories.length || 1}</p>
            </div>
            <div className="px-3.5 py-3 rounded-2xl bg-white/10 border border-white/10 backdrop-blur-xs">
              <p className="text-[10px] uppercase tracking-wider text-slate-300">Currency</p>
              <p className="text-lg sm:text-xl font-bold text-[#5eead4] mt-0.5">{currency}</p>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-7 space-y-6">
        {/* Category Navigation Strip */}
        {categories.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => {
                setCategory('');
                setPage(1);
              }}
              className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap border transition-all ${
                !category
                  ? 'bg-[#0B1B31] dark:bg-[#079FAD] text-white border-[#0B1B31] dark:border-[#079FAD] shadow-xs'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-[#E5EDF5] dark:border-slate-800 hover:border-[#079FAD]'
              }`}
            >
              All Categories
            </button>
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setCategory(c);
                  setPage(1);
                }}
                className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap border transition-all ${
                  category === c
                    ? 'bg-[#079FAD] text-white border-[#079FAD] shadow-xs'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-[#E5EDF5] dark:border-slate-800 hover:border-[#079FAD]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        )}

        {/* Mobile Search + Filter Toggle */}
        <div className="md:hidden flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              aria-label="Mobile catalog search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search products or SKU..."
              className="w-full pl-9 pr-8 py-2 bg-white dark:bg-slate-900 border border-[#E5EDF5] dark:border-slate-800 rounded-xl text-sm text-[#10213F] dark:text-slate-100 focus:outline-none focus:border-[#079FAD]"
            />
          </div>
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white dark:bg-slate-900 border border-[#E5EDF5] dark:border-slate-800 rounded-xl text-xs font-semibold text-[#10213F] dark:text-slate-200 shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filters
          </button>
        </div>

        {/* Filter & Sort Toolbar */}
        <div
          className={`bg-white dark:bg-slate-900 rounded-2xl border border-[#E5EDF5] dark:border-slate-800 p-4 space-y-3 shadow-xs ${
            mobileFiltersOpen ? 'block' : 'hidden md:block'
          }`}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <select
              aria-label="Filter by brand"
              value={brand}
              onChange={(e) => {
                setBrand(e.target.value);
                setPage(1);
              }}
              className="px-3.5 py-2.5 bg-[#F3F7FC] dark:bg-slate-800 border border-[#E5EDF5] dark:border-slate-700 rounded-xl text-sm text-[#10213F] dark:text-slate-100 focus:outline-none focus:border-[#079FAD]"
            >
              <option value="">All Brands</option>
              {brands.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>

            <select
              aria-label="Filter by availability"
              value={stockStatus}
              onChange={(e) => {
                setStockStatus(e.target.value);
                setPage(1);
              }}
              className="px-3.5 py-2.5 bg-[#F3F7FC] dark:bg-slate-800 border border-[#E5EDF5] dark:border-slate-700 rounded-xl text-sm text-[#10213F] dark:text-slate-100 focus:outline-none focus:border-[#079FAD]"
            >
              <option value="">All Availability</option>
              <option value="IN_STOCK">In Stock</option>
              <option value="LOW_STOCK">Low Stock</option>
              <option value="OUT_OF_STOCK">Out of Stock</option>
            </select>

            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                aria-label="Minimum price"
                value={minPrice}
                onChange={(e) => {
                  setMinPrice(e.target.value);
                  setPage(1);
                }}
                placeholder={`Min ${currency}`}
                className="w-full px-3 py-2.5 bg-[#F3F7FC] dark:bg-slate-800 border border-[#E5EDF5] dark:border-slate-700 rounded-xl text-sm text-[#10213F] dark:text-slate-100 focus:outline-none focus:border-[#079FAD]"
              />
              <input
                type="number"
                min={0}
                aria-label="Maximum price"
                value={maxPrice}
                onChange={(e) => {
                  setMaxPrice(e.target.value);
                  setPage(1);
                }}
                placeholder={`Max ${currency}`}
                className="w-full px-3 py-2.5 bg-[#F3F7FC] dark:bg-slate-800 border border-[#E5EDF5] dark:border-slate-700 rounded-xl text-sm text-[#10213F] dark:text-slate-100 focus:outline-none focus:border-[#079FAD]"
              />
            </div>

            <select
              aria-label="Sort storefront products"
              value={sortOption}
              onChange={(e) => {
                setSortOption(e.target.value);
                setPage(1);
              }}
              className="px-3.5 py-2.5 bg-[#F3F7FC] dark:bg-slate-800 border border-[#E5EDF5] dark:border-slate-700 rounded-xl text-sm font-medium text-[#10213F] dark:text-slate-100 focus:outline-none focus:border-[#079FAD]"
            >
              <option value="name:asc">Name: A to Z</option>
              <option value="name:desc">Name: Z to A</option>
              <option value="sellingPrice:asc">Price: Low to High</option>
              <option value="sellingPrice:desc">Price: High to Low</option>
              <option value="createdAt:desc">Newest Arrivals</option>
            </select>
          </div>

          {hasActiveFilters && (
            <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
              <span>Showing filtered catalogue results</span>
              <button
                type="button"
                onClick={clearFilters}
                className="font-semibold text-[#079FAD] hover:underline"
              >
                Clear all filters
              </button>
            </div>
          )}
        </div>

        {/* Product Grid */}
        {products.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-[#E5EDF5] dark:border-slate-800 p-12 text-center space-y-3">
            <Package className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="text-base font-semibold text-[#10213F] dark:text-slate-100">No published products match your search.</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Try clearing filters or searching another SKU.</p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="px-4 py-2 rounded-xl bg-[#079FAD] text-white text-xs font-semibold hover:bg-[#068894]"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {products.map((p) => (
              <StorefrontCard
                key={p.id}
                product={p}
                organizationSlug={organizationSlug}
                currency={currency}
              />
            ))}
          </div>
        )}

        {/* Pagination */}
        {meta && meta.totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 pt-4">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-4 py-2 bg-white dark:bg-slate-900 border border-[#E5EDF5] dark:border-slate-800 rounded-xl text-sm font-medium disabled:opacity-40 hover:border-[#079FAD]"
            >
              Previous
            </button>
            <span className="text-sm text-slate-600 dark:text-slate-400">
              Page {meta.page} of {meta.totalPages} ({meta.total} products)
            </span>
            <button
              type="button"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-4 py-2 bg-white dark:bg-slate-900 border border-[#E5EDF5] dark:border-slate-800 rounded-xl text-sm font-medium disabled:opacity-40 hover:border-[#079FAD]"
            >
              Next
            </button>
          </div>
        )}
      </main>

      <footer className="border-t border-[#E5EDF5] dark:border-slate-800 bg-white dark:bg-slate-900 py-5 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#079FAD]" />
            Verified live inventory storefront for <strong className="text-[#10213F] dark:text-slate-100">{store?.name}</strong>
          </span>
          <span>Powered by GoodsTrail</span>
        </div>
      </footer>
    </div>
  );
}
