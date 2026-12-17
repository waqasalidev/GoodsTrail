import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { Badge } from '../components/ui/Badge';

export function WarehouseDetailsPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/warehouses/${id}`)
      .then((res) => setData(res.data.data))
      .catch((err) => setError(getErrorMessage(err)));
  }, [id]);

  if (error) return <div className="p-4 bg-rose-50 text-rose-700 rounded-xl text-sm">{error}</div>;
  if (!data) return <div className="h-48 bg-white rounded-xl border border-slate-200 animate-pulse" />;

  const { warehouse, inventory } = data;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/warehouses" className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100">
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-slate-900">{warehouse.name}</h1>
            <Badge status={warehouse.isActive ? 'ACTIVE' : 'INACTIVE'} />
          </div>
          <p className="text-xs font-mono text-slate-500">
            Code: {warehouse.code} · Type: {warehouse.type}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-sm font-semibold text-slate-800 mb-3">Warehouse Inventory</h2>
        {inventory.length === 0 ? (
          <p className="text-sm text-slate-400">No stock stored in this warehouse yet.</p>
        ) : (
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                <th className="py-2">Product</th>
                <th className="py-2">SKU</th>
                <th className="py-2">On Hand</th>
                <th className="py-2">Reserved</th>
                <th className="py-2">Available</th>
                <th className="py-2">Quarantined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {inventory.map((inv) => (
                <tr key={inv._id}>
                  <td className="py-2.5 font-medium">{inv.productId?.name}</td>
                  <td className="py-2.5 font-mono text-xs">{inv.productId?.sku}</td>
                  <td className="py-2.5">{inv.onHandQty}</td>
                  <td className="py-2.5">{inv.reservedQty}</td>
                  <td className="py-2.5 font-semibold text-teal-700">{inv.availableQty}</td>
                  <td className="py-2.5 text-rose-600">{inv.quarantinedQty}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
