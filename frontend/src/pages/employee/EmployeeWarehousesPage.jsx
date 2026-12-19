import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Warehouse, Search } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';

export function EmployeeWarehousesPage() {
  const [search, setSearch] = useState('');
  const { data: warehouses = [], isLoading, isError, error } = useQuery({
    queryKey: ['employee', 'warehouses'],
    queryFn: async () => (await api.get('/employee/warehouses')).data.data || [],
  });

  const q = search.trim().toLowerCase();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Warehouses</h1>
          <p className="text-sm text-slate-500">View accessible warehouses and item quantities.</p>
        </div>
        <div className="relative sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter product or warehouse..."
            className="w-full pl-9 pr-3.5 py-2 bg-white border border-slate-200 rounded-lg text-sm"
          />
        </div>
      </div>

      {isError && <div className="p-4 bg-rose-50 text-rose-700 rounded-xl text-sm">{getErrorMessage(error)}</div>}

      {isLoading ? (
        <div className="h-48 bg-white rounded-xl border border-slate-200 animate-pulse" />
      ) : (
        <div className="space-y-4">
          {warehouses
            .filter(
              (w) =>
                !q ||
                w.name.toLowerCase().includes(q) ||
                w.code.toLowerCase().includes(q) ||
                w.items.some((i) => i.productName?.toLowerCase().includes(q) || i.sku?.toLowerCase().includes(q))
            )
            .map((w) => (
              <div key={w._id} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Warehouse className="w-4 h-4 text-teal-600" />
                    <span className="font-semibold text-slate-900">{w.name}</span>
                    <span className="text-xs font-mono text-slate-500">({w.code})</span>
                  </div>
                  <span className="text-xs font-semibold text-slate-700">{w.totalAvailableUnits} available units</span>
                </div>
                {w.items.length === 0 ? (
                  <p className="p-4 text-sm text-slate-400">No inventory items in this warehouse.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {w.items
                      .filter((i) => !q || i.productName?.toLowerCase().includes(q) || i.sku?.toLowerCase().includes(q) || w.name.toLowerCase().includes(q))
                      .map((item) => (
                        <div key={item._id} className="px-5 py-2.5 flex items-center justify-between text-sm">
                          <div>
                            <p className="font-medium text-slate-900">{item.productName}</p>
                            <p className="text-xs text-slate-500 font-mono">{item.sku}</p>
                          </div>
                          <span className="font-semibold text-slate-800">{item.availableQty} avail</span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
