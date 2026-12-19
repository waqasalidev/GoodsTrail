import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, Package } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';

const STATUS_BADGES = {
  IN_STOCK: 'bg-emerald-50 text-emerald-700',
  LOW_STOCK: 'bg-amber-50 text-amber-700',
  OUT_OF_STOCK: 'bg-rose-50 text-rose-700',
};

export function EmployeeProductsPage() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [selected, setSelected] = useState(null);

  const { data: products = [], isLoading, isError, error } = useQuery({
    queryKey: ['employee', 'products', search, category],
    queryFn: async () => {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (category.trim()) params.category = category.trim();
      const res = await api.get('/employee/products', { params });
      return res.data.data || [];
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Product Lookup</h1>
        <p className="text-sm text-slate-500">Search by product name, SKU, or barcode to check live availability.</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, SKU, or barcode..."
            className="w-full pl-9 pr-3.5 py-2 bg-white border border-slate-200 rounded-lg text-sm"
          />
        </div>
        <input
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          placeholder="Filter category..."
          className="sm:w-56 px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-sm"
        />
      </div>

      {isError && (
        <div className="p-4 bg-rose-50 text-rose-700 rounded-xl text-sm">{getErrorMessage(error)}</div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 bg-white rounded-xl border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="p-10 text-center bg-white rounded-xl border border-slate-200 text-sm text-slate-400">
          No matching products found.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {products.map((p) => (
            <div
              key={p._id}
              onClick={() => setSelected(p)}
              className="bg-white rounded-xl border border-slate-200 p-4 hover:border-teal-500 cursor-pointer transition-colors space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  {p.imageUrl ? (
                    <img src={p.imageUrl} alt={p.name} className="w-11 h-11 rounded-lg object-cover border border-slate-200 shrink-0" />
                  ) : (
                    <div className="w-11 h-11 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 shrink-0">
                      <Package className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="font-semibold text-slate-900 text-sm truncate">{p.name}</h3>
                    <p className="text-xs text-slate-500 font-mono truncate">{p.sku}</p>
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${STATUS_BADGES[p.stockStatus]}`}>
                  {p.stockStatus.replace('_', ' ')}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-600 pt-2 border-t border-slate-100">
                <span>{p.category}</span>
                <span className="font-semibold text-slate-900">{p.availableQty} {p.unitOfMeasure} available</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" onClick={() => setSelected(null)}>
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{selected.name}</h2>
                <p className="text-xs text-slate-500 font-mono">
                  SKU: {selected.sku} {selected.barcode ? `• Barcode: ${selected.barcode}` : ''}
                </p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="text-xs text-slate-500 hover:text-slate-900">
                Close
              </button>
            </div>
            {selected.description && <p className="text-sm text-slate-600">{selected.description}</p>}

            <div>
              <h3 className="text-xs font-semibold text-slate-500 uppercase mb-2">Warehouse Availability</h3>
              {!selected.warehouseStock?.length ? (
                <p className="text-xs text-slate-400">No warehouse stock records.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg text-sm">
                  {selected.warehouseStock.map((ws, idx) => (
                    <div key={idx} className="px-3 py-2 flex justify-between">
                      <span>{ws.warehouseName} ({ws.warehouseCode})</span>
                      <span className="font-semibold">{ws.availableQty} available</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {selected.batches?.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold text-slate-500 uppercase mb-2">Active Batches</h3>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg text-xs">
                  {selected.batches.map((b) => (
                    <div key={b._id} className="px-3 py-2 flex justify-between">
                      <span className="font-mono">{b.batchNumber}</span>
                      <span>{b.availableQuantity} units • Exp: {b.expiryDate ? new Date(b.expiryDate).toLocaleDateString() : 'N/A'}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
