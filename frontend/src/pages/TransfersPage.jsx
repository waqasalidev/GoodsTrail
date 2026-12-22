import { useCallback, useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Plus } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { addToast } from '../store/uiSlice';
import { DataTable } from '../components/ui/DataTable';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';

export function TransfersPage() {
  const dispatch = useDispatch();
  const [items, setItems] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    sourceWarehouseId: '',
    destinationWarehouseId: '',
    productId: '',
    quantity: 10,
    notes: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [trfRes, whRes, prodRes] = await Promise.all([
        api.get('/transfers?limit=50'),
        api.get('/warehouses?limit=100'),
        api.get('/products?limit=100'),
      ]);
      setItems(trfRes.data.data);
      setWarehouses(whRes.data.data);
      setProducts(prodRes.data.data);
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    } finally {
      setLoading(false);
    }
  }, [dispatch]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/transfers', { ...form, quantity: Number(form.quantity) });
      dispatch(addToast({ type: 'success', message: 'Stock transfer requested' }));
      setModalOpen(false);
      load();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const triggerAction = async (id, action, label) => {
    try {
      await api.post(`/transfers/${id}/${action}`);
      dispatch(addToast({ type: 'success', message: `Transfer ${label}` }));
      load();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const columns = [
    { key: 'transferNumber', label: 'Transfer #', render: (r) => <span className="font-mono text-xs font-semibold">{r.transferNumber}</span> },
    { key: 'product', label: 'Product', render: (r) => r.productId?.name },
    { key: 'route', label: 'Route', render: (r) => `${r.sourceWarehouseId?.code} → ${r.destinationWarehouseId?.code}` },
    { key: 'quantity', label: 'Qty' },
    { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
    {
      key: 'actions',
      label: 'Workflow',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          {r.status === 'REQUESTED' && (
            <button onClick={() => triggerAction(r._id, 'approve', 'approved')} className="px-2.5 py-1 text-xs bg-teal-50 text-teal-700 rounded-md font-medium">
              Approve
            </button>
          )}
          {r.status === 'APPROVED' && (
            <button onClick={() => triggerAction(r._id, 'dispatch', 'dispatched from source')} className="px-2.5 py-1 text-xs bg-navy-900 text-white rounded-md font-medium">
              Dispatch Source
            </button>
          )}
          {r.status === 'IN_TRANSIT' && (
            <button onClick={() => triggerAction(r._id, 'receive', 'received at destination')} className="px-2.5 py-1 text-xs bg-emerald-600 text-white rounded-md font-medium">
              Confirm Receipt
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Stock Transfers</h1>
          <p className="text-sm text-slate-500">Inter-warehouse stock movement with source-to-destination accounting.</p>
        </div>
        <button onClick={() => setModalOpen(true)} className="inline-flex items-center gap-2 px-4 py-2 bg-navy-900 text-white text-sm font-medium rounded-lg">
          <Plus className="w-4 h-4" />
          Request Transfer
        </button>
      </div>

      <DataTable columns={columns} data={items} loading={loading} />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Request Stock Transfer">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Source Warehouse</label>
              <select required value={form.sourceWarehouseId} onChange={(e) => setForm({ ...form, sourceWarehouseId: e.target.value })} className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]">
                <option value="">Select source...</option>
                {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name} ({w.code})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Destination Warehouse</label>
              <select required value={form.destinationWarehouseId} onChange={(e) => setForm({ ...form, destinationWarehouseId: e.target.value })} className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]">
                <option value="">Select destination...</option>
                {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name} ({w.code})</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Product</label>
              <select required value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })} className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]">
                <option value="">Select product...</option>
                {products.map((p) => <option key={p._id} value={p._id}>{p.name} ({p.sku})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Quantity</label>
              <input type="number" min={1} required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className="w-full px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100" />
            </div>
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="px-4 py-2 bg-teal-600 text-white text-sm font-medium rounded-lg">Create Transfer</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
