import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, QrCode } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { QrModal } from '../components/ui/QrModal';

export function ProductDetailsPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [qrData, setQrData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/products/${id}`)
      .then((res) => setData(res.data.data))
      .catch((err) => setError(getErrorMessage(err)));
  }, [id]);

  if (error) {
    return <div className="p-4 bg-rose-50 text-rose-700 rounded-xl text-sm">{error}</div>;
  }
  if (!data) {
    return <div className="h-48 bg-white rounded-xl border border-slate-200 animate-pulse" />;
  }

  const { product, inventory } = data;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link to="/products" className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{product.name}</h1>
            <p className="text-xs font-mono text-slate-500">SKU: {product.sku}</p>
          </div>
        </div>
        <button
          onClick={() => api.get(`/products/${id}/qr`).then((r) => setQrData(r.data.data))}
          className="inline-flex items-center gap-2 px-4 py-2 bg-navy-900 text-white text-sm font-medium rounded-lg"
        >
          <QrCode className="w-4 h-4" />
          Show QR
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-xs text-slate-500">Category</p>
          <p className="font-semibold mt-1">{product.category}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-xs text-slate-500">Unit Cost</p>
          <p className="font-semibold mt-1">${product.unitCost}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-xs text-slate-500">Selling Price</p>
          <p className="font-semibold mt-1">${product.sellingPrice}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-xs text-slate-500">Min Stock Threshold</p>
          <p className="font-semibold mt-1">
            {product.minStockLevel} {product.unitOfMeasure}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-sm font-semibold text-slate-800 mb-3">Warehouse Stock Levels</h2>
        {inventory.length === 0 ? (
          <p className="text-sm text-slate-400">No inventory recorded for this product yet.</p>
        ) : (
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                <th className="py-2">Warehouse</th>
                <th className="py-2">On Hand</th>
                <th className="py-2">Reserved</th>
                <th className="py-2">Available</th>
                <th className="py-2">Quarantined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {inventory.map((inv) => (
                <tr key={inv._id}>
                  <td className="py-2.5 font-medium">
                    {inv.warehouseId?.name} ({inv.warehouseId?.code})
                  </td>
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

      <QrModal open={Boolean(qrData)} onClose={() => setQrData(null)} title={product.name} qrData={qrData} />
    </div>
  );
}
