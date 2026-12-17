import { useCallback, useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Plus } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { addToast } from '../store/uiSlice';
import { DataTable } from '../components/ui/DataTable';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';

export function PurchaseOrdersPage() {
  const dispatch = useDispatch();
  const [items, setItems] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    supplierId: '',
    warehouseId: '',
    productId: '',
    quantity: 50,
    unitPrice: 10,
    batchNumber: '',
    expiryDate: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [poRes, supRes, whRes, prodRes] = await Promise.all([
        api.get('/purchase-orders?limit=50'),
        api.get('/suppliers?limit=100'),
        api.get('/warehouses?limit=100'),
        api.get('/products?limit=100'),
      ]);
      setItems(poRes.data.data);
      setSuppliers(supRes.data.data);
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
      await api.post('/purchase-orders', {
        supplierId: form.supplierId,
        warehouseId: form.warehouseId,
        items: [
          {
            productId: form.productId,
            quantity: Number(form.quantity),
            unitPrice: Number(form.unitPrice),
            batchNumber: form.batchNumber || undefined,
            expiryDate: form.expiryDate || undefined,
          },
        ],
      });
      dispatch(addToast({ type: 'success', message: 'Purchase order created' }));
      setModalOpen(false);
      load();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const triggerAction = async (id, action, label) => {
    try {
      await api.post(`/purchase-orders/${id}/${action}`);
      dispatch(addToast({ type: 'success', message: `PO ${label}` }));
      load();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const columns = [
    {
      key: 'orderNumber',
      label: 'PO #',
      render: (r) => <span className="font-mono text-xs font-semibold">{r.orderNumber}</span>,
    },
    { key: 'supplier', label: 'Supplier', render: (r) => r.supplierId?.name },
    { key: 'warehouse', label: 'Warehouse', render: (r) => r.warehouseId?.code },
    { key: 'totalAmount', label: 'Total', render: (r) => `$${r.totalAmount?.toLocaleString()}` },
    { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
    {
      key: 'actions',
      label: 'Workflow',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          {r.status === 'DRAFT' && (
            <button
              onClick={() => triggerAction(r._id, 'submit', 'submitted')}
              className="px-2.5 py-1 text-xs bg-amber-50 text-amber-800 rounded-md hover:bg-amber-100 font-medium"
            >
              Submit
            </button>
          )}
          {(r.status === 'DRAFT' || r.status === 'SUBMITTED') && (
            <button
              onClick={() => triggerAction(r._id, 'approve', 'approved')}
              className="px-2.5 py-1 text-xs bg-teal-50 text-teal-700 rounded-md hover:bg-teal-100 font-medium"
            >
              Approve
            </button>
          )}
          {r.status === 'APPROVED' && (
            <button
              onClick={() => triggerAction(r._id, 'receive', 'received into stock')}
              className="px-2.5 py-1 text-xs bg-navy-900 text-white rounded-md hover:bg-navy-800 font-medium"
            >
              Receive Stock
            </button>
          )}
          {r.status === 'RECEIVED' && (
            <button
              onClick={() => triggerAction(r._id, 'complete', 'completed')}
              className="px-2.5 py-1 text-xs bg-emerald-50 text-emerald-700 rounded-md hover:bg-emerald-100 font-medium"
            >
              Complete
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
          <h1 className="text-2xl font-bold text-slate-900">Purchase Orders</h1>
          <p className="text-sm text-slate-500">
            DRAFT → SUBMITTED → APPROVED → RECEIVED → COMPLETED
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-navy-900 text-white text-sm font-medium rounded-lg"
        >
          <Plus className="w-4 h-4" />
          New Purchase Order
        </button>
      </div>

      <DataTable columns={columns} data={items} loading={loading} />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Purchase Order">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Supplier</label>
              <select
                required
                value={form.supplierId}
                onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
              >
                <option value="">Select supplier...</option>
                {suppliers.map((s) => (
                  <option key={s._id} value={s._id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Receiving Warehouse</label>
              <select
                required
                value={form.warehouseId}
                onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
              >
                <option value="">Select warehouse...</option>
                {warehouses.map((w) => (
                  <option key={w._id} value={w._id}>{w.name} ({w.code})</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Product</label>
            <select
              required
              value={form.productId}
              onChange={(e) => setForm({ ...form, productId: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
            >
              <option value="">Select product...</option>
              {products.map((p) => (
                <option key={p._id} value={p._id}>{p.name} ({p.sku})</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Quantity</label>
              <input type="number" min={1} required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Unit Price ($)</label>
              <input type="number" step="0.01" min={0} required value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Batch # (optional)</label>
              <input value={form.batchNumber} onChange={(e) => setForm({ ...form, batchNumber: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm uppercase font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Expiry Date</label>
              <input type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="px-4 py-2 bg-teal-600 text-white text-sm font-medium rounded-lg">Create PO</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
