import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { Plus, QrCode, Archive, ExternalLink } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { addToast } from '../store/uiSlice';
import { DataTable } from '../components/ui/DataTable';
import { Modal } from '../components/ui/Modal';
import { QrModal } from '../components/ui/QrModal';

export function ProductsPage() {
  const dispatch = useDispatch();
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [qrData, setQrData] = useState(null);
  const [form, setForm] = useState({
    name: '',
    sku: '',
    category: 'General',
    unitOfMeasure: 'UNIT',
    minStockLevel: 10,
    unitCost: 0,
    sellingPrice: 0,
    description: '',
  });

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/products', { params: { page, search, limit: 15 } });
      setItems(data.data);
      setMeta(data.meta);
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    } finally {
      setLoading(false);
    }
  }, [page, search, dispatch]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/products', {
        ...form,
        sku: form.sku.trim() || undefined,
        minStockLevel: Number(form.minStockLevel),
        unitCost: Number(form.unitCost),
        sellingPrice: Number(form.sellingPrice),
      });
      dispatch(addToast({ type: 'success', message: 'Product created' }));
      setModalOpen(false);
      setForm({
        name: '',
        sku: '',
        category: 'General',
        unitOfMeasure: 'UNIT',
        minStockLevel: 10,
        unitCost: 0,
        sellingPrice: 0,
        description: '',
      });
      loadProducts();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const handleQr = async (id) => {
    try {
      const { data } = await api.get(`/products/${id}/qr`);
      setQrData(data.data);
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const handleArchive = async (id) => {
    try {
      await api.delete(`/products/${id}`);
      dispatch(addToast({ type: 'info', message: 'Product archived' }));
      loadProducts();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const columns = [
    {
      key: 'sku',
      label: 'SKU',
      render: (r) => <span className="font-mono text-xs font-semibold text-navy-900">{r.sku}</span>,
    },
    {
      key: 'name',
      label: 'Product Name',
      render: (r) => (
        <Link to={`/products/${r._id}`} className="font-medium text-slate-900 hover:text-teal-600">
          {r.name}
        </Link>
      ),
    },
    { key: 'category', label: 'Category' },
    { key: 'unitOfMeasure', label: 'UoM' },
    {
      key: 'unitCost',
      label: 'Cost / Price',
      render: (r) => (
        <span className="text-xs">
          ${r.unitCost} / <span className="font-semibold">${r.sellingPrice}</span>
        </span>
      ),
    },
    { key: 'minStockLevel', label: 'Min Stock' },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-2">
          <Link
            to={`/products/${r._id}`}
            className="p-1.5 rounded-lg text-slate-500 hover:text-teal-600 hover:bg-slate-100"
            title="View details"
          >
            <ExternalLink className="w-4 h-4" />
          </Link>
          <button
            onClick={() => handleQr(r._id)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-navy-900 hover:bg-slate-100"
            title="QR Code"
          >
            <QrCode className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleArchive(r._id)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
            title="Archive product"
          >
            <Archive className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Products</h1>
          <p className="text-sm text-slate-500">Manage SKUs, categories, pricing, and reorder thresholds.</p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-navy-900 text-white text-sm font-medium rounded-lg hover:bg-navy-800"
        >
          <Plus className="w-4 h-4" />
          Add Product
        </button>
      </div>

      <DataTable
        columns={columns}
        data={items}
        loading={loading}
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Search by name, SKU, or category..."
        meta={meta}
        onPageChange={setPage}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Product">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                SKU (optional, auto-generated)
              </label>
              <input
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm uppercase font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <input
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Unit Cost ($)</label>
              <input
                type="number"
                step="0.01"
                value={form.unitCost}
                onChange={(e) => setForm({ ...form, unitCost: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Selling Price ($)</label>
              <input
                type="number"
                step="0.01"
                value={form.sellingPrice}
                onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Min Stock</label>
              <input
                type="number"
                value={form.minStockLevel}
                onChange={(e) => setForm({ ...form, minStockLevel: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-teal-600 text-white text-sm font-medium rounded-lg hover:bg-teal-500"
            >
              Save Product
            </button>
          </div>
        </form>
      </Modal>

      <QrModal open={Boolean(qrData)} onClose={() => setQrData(null)} title="Product QR" qrData={qrData} />
    </div>
  );
}
