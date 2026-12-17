import { useCallback, useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Plus } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { addToast } from '../store/uiSlice';
import { DataTable } from '../components/ui/DataTable';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';

export function SalesOrdersPage() {
  const dispatch = useDispatch();
  const [items, setItems] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    customerId: '',
    warehouseId: '',
    productId: '',
    quantity: 10,
    unitPrice: 25,
    allocationStrategy: 'FEFO',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [soRes, custRes, whRes, prodRes] = await Promise.all([
        api.get('/sales-orders?limit=50'),
        api.get('/customers?limit=100'),
        api.get('/warehouses?limit=100'),
        api.get('/products?limit=100'),
      ]);
      setItems(soRes.data.data);
      setCustomers(custRes.data.data);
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
      await api.post('/sales-orders', {
        customerId: form.customerId,
        warehouseId: form.warehouseId,
        allocationStrategy: form.allocationStrategy,
        items: [
          {
            productId: form.productId,
            quantity: Number(form.quantity),
            unitPrice: Number(form.unitPrice),
          },
        ],
      });
      dispatch(addToast({ type: 'success', message: 'Sales order created' }));
      setModalOpen(false);
      load();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const triggerAction = async (id, action, label) => {
    try {
      await api.post(`/sales-orders/${id}/${action}`);
      dispatch(addToast({ type: 'success', message: `Sales Order ${label}` }));
      load();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const columns = [
    {
      key: 'orderNumber',
      label: 'SO #',
      render: (r) => <span className="font-mono text-xs font-semibold">{r.orderNumber}</span>,
    },
    { key: 'customer', label: 'Customer', render: (r) => r.customerId?.name },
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
              onClick={() => triggerAction(r._id, 'confirm', 'confirmed')}
              className="px-2.5 py-1 text-xs bg-sky-50 text-sky-700 rounded-md hover:bg-sky-100 font-medium"
            >
              Confirm
            </button>
          )}
          {['DRAFT', 'CONFIRMED'].includes(r.status) && (
            <button
              onClick={() => triggerAction(r._id, 'reserve', 'inventory reserved')}
              className="px-2.5 py-1 text-xs bg-teal-50 text-teal-700 rounded-md hover:bg-teal-100 font-medium"
            >
              Reserve Stock
            </button>
          )}
          {['CONFIRMED', 'RESERVED'].includes(r.status) && (
            <button
              onClick={() => triggerAction(r._id, 'dispatch', 'dispatched')}
              className="px-2.5 py-1 text-xs bg-navy-900 text-white rounded-md hover:bg-navy-800 font-medium"
            >
              Dispatch
            </button>
          )}
          {r.status === 'DISPATCHED' && (
            <button
              onClick={() => triggerAction(r._id, 'deliver', 'delivered')}
              className="px-2.5 py-1 text-xs bg-emerald-50 text-emerald-700 rounded-md hover:bg-emerald-100 font-medium"
            >
              Mark Delivered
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
          <h1 className="text-2xl font-bold text-slate-900">Sales Orders</h1>
          <p className="text-sm text-slate-500">
            DRAFT → CONFIRMED → RESERVED → DISPATCHED → DELIVERED
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-navy-900 text-white text-sm font-medium rounded-lg"
        >
          <Plus className="w-4 h-4" />
          New Sales Order
        </button>
      </div>

      <DataTable columns={columns} data={items} loading={loading} />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Sales Order">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Customer</label>
              <select required value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white">
                <option value="">Select customer...</option>
                {customers.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Fulfillment Warehouse</label>
              <select required value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white">
                <option value="">Select warehouse...</option>
                {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name} ({w.code})</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Product</label>
            <select required value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white">
              <option value="">Select product...</option>
              {products.map((p) => <option key={p._id} value={p._id}>{p.name} ({p.sku})</option>)}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Quantity</label>
              <input type="number" min={1} required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Unit Price ($)</label>
              <input type="number" step="0.01" min={0} required value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Strategy</label>
              <select value={form.allocationStrategy} onChange={(e) => setForm({ ...form, allocationStrategy: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white">
                <option value="FEFO">FEFO</option>
                <option value="FIFO">FIFO</option>
              </select>
            </div>
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="px-4 py-2 bg-teal-600 text-white text-sm font-medium rounded-lg">Create SO</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
