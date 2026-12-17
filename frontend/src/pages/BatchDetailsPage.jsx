import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, QrCode, GitBranch } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { Badge } from '../components/ui/Badge';
import { QrModal } from '../components/ui/QrModal';

export function BatchDetailsPage() {
  const { id } = useParams();
  const [batch, setBatch] = useState(null);
  const [qrData, setQrData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/batches/${id}`)
      .then((res) => setBatch(res.data.data))
      .catch((err) => setError(getErrorMessage(err)));
  }, [id]);

  if (error) return <div className="p-4 bg-rose-50 text-rose-700 rounded-xl text-sm">{error}</div>;
  if (!batch) return <div className="h-48 bg-white rounded-xl border border-slate-200 animate-pulse" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/batches" className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold font-mono text-slate-900">{batch.batchNumber}</h1>
              <Badge status={batch.status} />
            </div>
            <p className="text-sm text-slate-500">
              {batch.productId?.name} ({batch.productId?.sku})
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to={`/traceability?batchId=${batch._id}`}
            className="inline-flex items-center gap-2 px-4 py-2 bg-teal-600 text-white text-sm font-medium rounded-lg"
          >
            <GitBranch className="w-4 h-4" />
            Full Traceability
          </Link>
          <button
            onClick={() => api.get(`/batches/${id}/qr`).then((r) => setQrData(r.data.data))}
            className="inline-flex items-center gap-2 px-4 py-2 bg-navy-900 text-white text-sm font-medium rounded-lg"
          >
            <QrCode className="w-4 h-4" />
            QR Code
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-xs text-slate-500">Warehouse</p>
          <p className="font-semibold mt-1">{batch.warehouseId?.name}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-xs text-slate-500">Available / Initial</p>
          <p className="font-semibold mt-1">
            {batch.availableQuantity} / {batch.initialQuantity}
          </p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-xs text-slate-500">Supplier</p>
          <p className="font-semibold mt-1">{batch.supplierId?.name || 'Direct Receive'}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-xs text-slate-500">Expiry Date</p>
          <p className="font-semibold mt-1">
            {batch.expiryDate ? new Date(batch.expiryDate).toLocaleDateString() : 'N/A'}
          </p>
        </div>
      </div>

      <QrModal open={Boolean(qrData)} onClose={() => setQrData(null)} title={batch.batchNumber} qrData={qrData} />
    </div>
  );
}
