import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import axios from 'axios';
import { Search, Store, Package, AlertCircle } from 'lucide-react';

const apiBase = import.meta.env.VITE_API_URL || '/api/v1';

const AVAILABILITY_BADGE = {
  IN_STOCK: { label: 'In Stock', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  LOW_STOCK: { label: 'Low Stock', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  OUT_OF_STOCK: { label: 'Out of Stock', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export function StorefrontPage() {
  const { organizationSlug } = useParams();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['public-store', organizationSlug, search, category, page],
    queryFn: async () => {
      const res = await axios.get(`${apiBase}/public/store/${organizationSlug}`, {
        params: {
          page,
          limit: 12,
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(category ? { category } : {}),
        },
      });
      return res.data;
    },
    retry: false,
  });

  const statusCode = error?.response?.status;
  const errCode = error?.response?.data?.code;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 py-10 px-4">
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="h-28 bg-white rounded-2xl border border-slate-200 animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-64 bg-white rounded-2xl border border-slate-200 animate-pulse" />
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
  const meta = data?.meta;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="bg-navy-950 text-white border-b border-navy-800">
        <div className="max-w-6xl mx-auto px-4 py-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            {store?.logoUrl ? (
              <img src={store.logoUrl} alt={store.name} className="w-14 h-14 rounded-xl object-cover bg-white p-1" />
            ) : (
              <div className="w-14 h-14 rounded-xl bg-teal-500 text-navy-950 flex items-center justify-center">
                <Store className="w-7 h-7" />
              </div>
            )}
            <div>
              <p className="text-xs font-semibold text-teal-400 uppercase tracking-wider">{store?.name}</p>
              <h1 className="text-2xl font-bold">{store?.storefront?.headline || store?.name}</h1>
              {store?.storefront?.description && (
                <p className="text-sm text-slate-300 mt-1 max-w-2xl">{store.storefront.description}</p>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search products, brands, or categories..."
              className="w-full pl-9 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm"
            />
          </div>
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="sm:w-56 px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        {products.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-500">
            No published products match your search.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {products.map((p) => {
              const badge = AVAILABILITY_BADGE[p.availabilityStatus] || AVAILABILITY_BADGE.OUT_OF_STOCK;
              return (
                <Link
                  key={p.id}
                  to={`/store/${organizationSlug}/product/${p.id}`}
                  className="bg-white rounded-2xl border border-slate-200 overflow-hidden hover:border-teal-500 transition-colors flex flex-col"
                >
                  <div className="h-44 bg-slate-100 flex items-center justify-center overflow-hidden">
                    {p.imageUrl ? (
                      <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" />
                    ) : (
                      <Package className="w-10 h-10 text-slate-300" />
                    )}
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[11px] font-semibold text-teal-700 uppercase">{p.category}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badge.cls}`}>
                          {badge.label}
                          {p.availableQty !== undefined ? ` (${p.availableQty})` : ''}
                        </span>
                      </div>
                      <h2 className="font-bold text-slate-900 text-base">{p.name}</h2>
                      {p.description && (
                        <p className="text-xs text-slate-500 mt-1 line-clamp-2">{p.description}</p>
                      )}
                    </div>
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-lg font-bold text-slate-900">
                        ${Number(p.sellingPrice || 0).toFixed(2)}
                      </span>
                      <span className="text-xs text-slate-500">per {p.unitOfMeasure}</span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {meta && meta.totalPages > 1 && (
          <div className="flex justify-center gap-2 pt-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3.5 py-1.5 bg-white border border-slate-200 rounded-lg text-sm disabled:opacity-40"
            >
              Previous
            </button>
            <span className="px-3 py-1.5 text-sm text-slate-600">
              Page {meta.page} of {meta.totalPages}
            </span>
            <button
              type="button"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3.5 py-1.5 bg-white border border-slate-200 rounded-lg text-sm disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
