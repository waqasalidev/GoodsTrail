import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { QrCode, GitBranch } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { addToast } from '../store/uiSlice';
import { DataTable } from '../components/ui/DataTable';
import { Badge } from '../components/ui/Badge';
import { QrModal } from '../components/ui/QrModal';

export function BatchesPage() {
  const dispatch = useDispatch();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [qrData, setQrData] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/batches', { params: { search, limit: 50 } });
      setItems(data.data);
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    } finally {
      setLoading(false);
    }
  }, [search, dispatch]);

  useEffect(() => {
    load();
  }, [load]);

  const columns = [
    {
      key: 'batchNumber',
      label: 'Batch #',
      render: (r) => (
        <Link to={`/batches/${r._id}`} className="font-mono text-xs font-semibold text-navy-900 hover:text-teal-600">
          {r.batchNumber}
        </Link>
      ),
    },
    { key: 'product', label: 'Product', render: (r) => r.productId?.name },
    { key: 'warehouse', label: 'Warehouse', render: (r) => r.warehouseId?.code },
    {
      key: 'qty',
      label: 'Avail / Init',
      render: (r) => (
        <span className="text-xs">
          <strong className="text-teal-700">{r.availableQuantity}</strong> / {r.initialQuantity}
        </span>
      ),
    },
    {
      key: 'expiryDate',
      label: 'Expiry',
      render: (r) => (r.expiryDate ? new Date(r.expiryDate).toLocaleDateString() : '—'),
    },
    { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-2">
          <Link
            to={`/traceability?batchId=${r._id}`}
            className="p-1.5 rounded-lg text-slate-500 hover:text-teal-600 hover:bg-slate-100"
            title="View Traceability"
          >
            <GitBranch className="w-4 h-4" />
          </Link>
          <button
            onClick={() => api.get(`/batches/${r._id}/qr`).then((res) => setQrData(res.data.data))}
            className="p-1.5 rounded-lg text-slate-500 hover:text-navy-900 hover:bg-slate-100"
            title="QR Code"
          >
            <QrCode className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Product Batches</h1>
        <p className="text-sm text-slate-500">
          Track manufacturing lots, expiry dates, quarantine status, and QR labels.
        </p>
      </div>

      <DataTable
        columns={columns}
        data={items}
        loading={loading}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search batch number..."
      />

      <QrModal open={Boolean(qrData)} onClose={() => setQrData(null)} title="Batch QR" qrData={qrData} />
    </div>
  );
}
