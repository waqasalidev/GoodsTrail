import { useQuery } from '@tanstack/react-query';
import { Package, Warehouse, Boxes, AlertTriangle, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';

export function EmployeeDashboardPage() {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['employee', 'dashboard'],
    queryFn: async () => {
      const res = await api.get('/employee/dashboard');
      return res.data.data;
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-white rounded-xl border border-slate-200 animate-pulse" />
          ))}
        </div>
        <div className="h-64 bg-white rounded-xl border border-slate-200 animate-pulse" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-sm">
        {getErrorMessage(error)}
      </div>
    );
  }

  const kpis = data?.kpis || {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Employee Inventory Dashboard</h1>
        <p className="text-sm text-slate-500">Live stock levels, warehouse availability, and recent activity.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-teal-50 text-teal-700"><Package className="w-5 h-5" /></div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Active Products</p>
            <p className="text-xl font-bold text-slate-900">{kpis.totalProducts ?? 0}</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-700"><Boxes className="w-5 h-5" /></div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Available Units</p>
            <p className="text-xl font-bold text-slate-900">{kpis.totalAvailableUnits ?? 0}</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-slate-100 text-slate-700"><Warehouse className="w-5 h-5" /></div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Warehouses</p>
            <p className="text-xl font-bold text-slate-900">{kpis.totalWarehouses ?? 0}</p>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-amber-50 text-amber-700"><AlertTriangle className="w-5 h-5" /></div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Low / Out of Stock</p>
            <p className="text-xl font-bold text-slate-900">{kpis.lowStockCount ?? 0}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Warehouse Overview</h2>
          {!data?.warehouseOverview?.length ? (
            <p className="text-sm text-slate-400">No warehouses assigned.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.warehouseOverview.map((w) => (
                <div key={w._id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium text-slate-900">{w.name}</p>
                    <p className="text-xs text-slate-500 font-mono">{w.code}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-slate-900">{w.availableUnits} units</p>
                    <p className="text-xs text-slate-500">{w.distinctProducts} items</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Low-Stock Alerts</h2>
          {!data?.lowStockItems?.length ? (
            <p className="text-sm text-slate-400">All items are adequately stocked.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.lowStockItems.map((item) => (
                <div key={item._id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium text-slate-900">{item.productName}</p>
                    <p className="text-xs text-slate-500">{item.sku} • {item.warehouseCode}</p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                      item.stockStatus === 'OUT_OF_STOCK'
                        ? 'bg-rose-50 text-rose-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {item.availableQty} left
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-sm font-semibold text-slate-900 mb-3">Recent Stock Activity</h2>
        {!data?.recentMovements?.length ? (
          <p className="text-sm text-slate-400">No recent transactions recorded.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {data.recentMovements.map((m) => (
              <div key={m._id} className="py-2.5 flex items-center justify-between text-sm">
                <div className="flex items-center gap-2.5">
                  {m.quantity >= 0 ? (
                    <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <ArrowUpRight className="w-4 h-4 text-amber-600" />
                  )}
                  <div>
                    <p className="font-medium text-slate-900">{m.productId?.name || 'Product'}</p>
                    <p className="text-xs text-slate-500">
                      {m.type} • {m.warehouseId?.code} • {new Date(m.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
                <span className="font-mono font-semibold text-slate-800">
                  {m.quantity > 0 ? `+${m.quantity}` : m.quantity}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
