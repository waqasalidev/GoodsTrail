import { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { Search, Store, Package, AlertCircle, X, Eye } from 'lucide-react';
import { formatCurrency, resolveProductImage } from '../../utils/formatters';

const apiBase = import.meta.env.VITE_API_URL || '/api/v1';

const AVAILABILITY_BADGE = {
  IN_STOCK: { label: 'In Stock', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  LOW_STOCK: { label: 'Low Stock', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  OUT_OF_STOCK: { label: 'Out of Stock', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

function StorefrontCard({ product, organizationSlug, currency }) {
  const [imgError, setImgError] = useState(false);
  const badge = AVAILABILITY_BADGE[product.availabilityStatus] || AVAILABILITY_BADGE.OUT_OF_STOCK;

  return (
    <Link
      to={`/store/${organizationSlug}/product/${product.id}`}
      data-testid={`storefront-card-${product.sku}`}
      className="group bg-white rounded-2xl border border-slate-200 overflow-hidden hover:border-teal-500 hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200 flex flex-col"
    >
      <div className="relative aspect-[4/3] bg-slate-100 flex items-center justify-center overflow-hidden">
        {resolveProductImage(product) && !imgError ? (
          <img
            src={resolveProductImage(product)}
            alt={product.name}
            onError={() => setImgError(true)}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
        ) : (
          <div className="flex flex-col items-center gap-1.5 text-slate-300">
            <Package className="w-10 h-10" />
            <span className="text-[11px] font-medium text-slate-400">No Image</span>
          </div>
        )}
        <span className={`absolute top-3 left-3 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge.cls}`}>
          {badge.label}
          {product.availableQty !== undefined ? ` (${product.availableQty})` : ''}
        </span>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold text-teal-700 uppercase tracking-wide truncate">
            {product.category}
            {product.brand ? ` · ${product.brand}` : ''}
          </p>
          <h2 className="font-bold text-slate-900 text-sm line-clamp-2 group-hover:text-teal-700">
            {product.name}
          </h2>
          <p className="text-[11px] font-mono text-slate-400 truncate">SKU: {product.sku}</p>
          {product.description && (
            <p className="text-xs text-slate-500 mt-1 line-clamp-2">{product.description}</p>
          )}
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <div>
            <span className="text-lg font-bold text-slate-900">
              {formatCurrency(product.sellingPrice, currency)}
            </span>
            <span className="text-[11px] text-slate-500 ml-1">/ {product.unitOfMeasure}</span>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 group-hover:translate-x-0.5 transition-transform">
            <Eye className="w-3.5 h-3.5" />
            Details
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
      <div className="min-h-screen bg-slate-50 py-10 px-4">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="h-32 bg-white rounded-2xl border border-slate-200 animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="h-72 bg-white rounded-2xl border border-slate-200 animate-pulse" />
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
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 mx-auto flex items-center justify-center text-slate-500">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            {isDisabled
              ? 'Storefront Unavailable'
              : isNotFound
              ? 'Storefront Not Found'
              : 'Unable to Load Storefront'}
          </h1>
          <p className="text-sm text-slate-500">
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
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-navy-950 text-white border-b border-navy-800">
        <div className="max-w-7xl mx-auto px-4 py-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-4">
            {store?.logoUrl ? (
              <img
                src={resolveImageUrl(store.logoUrl)}
                alt={store.name}
                className="w-14 h-14 rounded-xl object-cover bg-white p-1 shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-xl bg-teal-500 text-navy-950 flex items-center justify-center shrink-0">
                <Store className="w-7 h-7" />
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-semibold text-teal-400 uppercase tracking-wider">{store?.name}</p>
                {store?.industry && (
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/10 text-slate-200">
                    {store.industry}
                  </span>
                )}
              </div>
              <h1 className="text-2xl font-bold">{store?.storefront?.headline || store?.name}</h1>
              {store?.storefront?.description && (
                <p className="text-sm text-slate-300 mt-1 max-w-2xl">{store.storefront.description}</p>
              )}
            </div>
          </div>
          {meta && (
            <div className="self-start md:self-center px-3.5 py-2 rounded-xl bg-white/10 border border-white/15 text-xs text-slate-200 shrink-0">
              <span className="font-bold text-white">{meta.total}</span>{' '}
              {meta.total === 1 ? 'Product' : 'Products'} Available
            </div>
          )}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8 space-y-6">
        {/* Category Pills */}
        {categories.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => {
                setCategory('');
                setPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors ${
                !category
                  ? 'bg-navy-950 text-white border-navy-950'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-teal-500'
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
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors ${
                  category === c
                    ? 'bg-teal-600 text-white border-teal-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-teal-500'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        )}

        {/* Search & Filter Toolbar */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="relative sm:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                aria-label="Search products"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by name, SKU, barcode, or brand..."
                className="w-full pl-9 pr-8 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-teal-500"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearch('');
                    setPage(1);
                  }}
                  className="absolute right-2.5 top-3 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <select
              aria-label="Filter by brand"
              value={brand}
              onChange={(e) => {
                setBrand(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm"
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
              className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm"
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
                placeholder="Min $"
                className="w-full px-2.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm"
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
                placeholder="Max $"
                className="w-full px-2.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm"
              />
            </div>

            <select
              aria-label="Sort storefront products"
              value={sortOption}
              onChange={(e) => {
                setSortOption(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm"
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
                className="font-semibold text-teal-700 hover:underline"
              >
                Clear all filters
              </button>
            </div>
          )}
        </div>

        {products.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
            <Package className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-medium text-slate-700">No published products match your search.</p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700"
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

        {meta && meta.totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium disabled:opacity-40 hover:border-teal-500"
            >
              Previous
            </button>
            <span className="text-sm text-slate-600">
              Page {meta.page} of {meta.totalPages} ({meta.total} products)
            </span>
            <button
              type="button"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium disabled:opacity-40 hover:border-teal-500"
            >
              Next
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
