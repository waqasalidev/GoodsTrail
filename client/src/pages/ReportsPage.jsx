import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';

export function ReportsPage() {
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/analytics/dashboard')
      .then((res) => setDashboard(res.data.data))
      .catch((err) => setError(getErrorMessage(err)));
  }, []);

  const downloadCsv = async () => {
    const { data } = await api.get('/inventory?limit=500');
    const rows = [
      ['Product', 'SKU', 'Warehouse', 'OnHand', 'Reserved', 'Available', 'Quarantined'],
      ...data.data.map((r) => [
        `"${r.productId?.name || ''}"`,
        r.productId?.sku || '',
        r.warehouseId?.code || '',
        r.onHandQty,
        r.reservedQty,
        r.availableQty,
        r.quarantinedQty,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `traceflow-inventory-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (error) return <div className="p-4 bg-rose-50 text-rose-700 rounded-xl text-sm">{error}</div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Reports &amp; Analytics</h1>
          <p className="text-sm text-slate-500">Export inventory valuations, low stock alerts, and warehouse KPIs.</p>
        </div>
        <button
          onClick={downloadCsv}
          className="inline-flex items-center gap-2 px-4 py-2 bg-navy-900 text-white text-sm font-medium rounded-lg hover:bg-navy-800"
        >
          <Download className="w-4 h-4" />
          Export Inventory CSV
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-sm font-semibold text-slate-800 mb-3">Low Stock Report</h2>
        {!dashboard?.lowStockItems?.length ? (
          <p className="text-sm text-slate-400">All stocked products are above minimum threshold.</p>
        ) : (
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                <th className="py-2">Product</th>
                <th className="py-2">SKU</th>
                <th className="py-2">Warehouse</th>
                <th className="py-2">Available</th>
                <th className="py-2">Min Level</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dashboard.lowStockItems.map((item, i) => (
                <tr key={i}>
                  <td className="py-2.5 font-medium">{item.name}</td>
                  <td className="py-2.5 font-mono text-xs">{item.sku}</td>
                  <td className="py-2.5">{item.warehouse}</td>
                  <td className="py-2.5 font-semibold text-rose-600">{item.availableQty}</td>
                  <td className="py-2.5">{item.minStockLevel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
