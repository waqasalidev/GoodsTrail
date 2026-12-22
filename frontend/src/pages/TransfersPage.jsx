import { useCallback, useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Plus } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { addToast } from '../store/uiSlice';
import { DataTable, Modal, Badge, Select, Input, FormField, Button } from '../components/ui';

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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Source Warehouse" required>
              <Select
                required
                value={form.sourceWarehouseId}
                onChange={(e) => setForm({ ...form, sourceWarehouseId: e.target.value })}
              >
                <option value="">Select source...</option>
                {warehouses.map((w) => (
                  <option key={w._id} value={w._id}>{w.name} ({w.code})</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Destination Warehouse" required>
              <Select
                required
                value={form.destinationWarehouseId}
                onChange={(e) => setForm({ ...form, destinationWarehouseId: e.target.value })}
              >
                <option value="">Select destination...</option>
                {warehouses.map((w) => (
                  <option key={w._id} value={w._id}>{w.name} ({w.code})</option>
                ))}
              </Select>
            </FormField>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Product" required>
              <Select
                required
                value={form.productId}
                onChange={(e) => setForm({ ...form, productId: e.target.value })}
              >
                <option value="">Select product...</option>
                {products.map((p) => (
                  <option key={p._id} value={p._id}>{p.name} ({p.sku})</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Quantity" required>
              <Input
                type="number"
                min={1}
                required
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
              />
            </FormField>
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent">Create Transfer</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
