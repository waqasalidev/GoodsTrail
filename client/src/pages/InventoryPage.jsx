import { useCallback, useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { ArrowDownToLine, ArrowUpFromLine } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { addToast } from '../store/uiSlice';
import { DataTable } from '../components/ui/DataTable';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';

export function InventoryPage() {
  const dispatch = useDispatch();
  const [tab, setTab] = useState('balances');
  const [inventory, setInventory] = useState([]);
  const [movements, setMovements] = useState([]);
  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [receiveOpen, setReceiveOpen] = useState(false);
  const [dispatchOpen, setDispatchOpen] = useState(false);

  const [recForm, setRecForm] = useState({
    productId: '',
    warehouseId: '',
    supplierId: '',
    batchNumber: '',
    expiryDate: '',
    quantity: 10,
    reason: 'Direct stock receive',
  });

  const [dispForm, setDispForm] = useState({
    productId: '',
    warehouseId: '',
    quantity: 5,
    strategy: 'FEFO',
    reason: 'Direct dispatch',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [invRes, movRes, prodRes, whRes, supRes] = await Promise.all([
        api.get('/inventory?limit=50'),
        api.get('/stock-movements?limit=50'),
        api.get('/products?limit=100'),
        api.get('/warehouses?limit=100'),
        api.get('/suppliers?limit=100'),
      ]);
      setInventory(invRes.data.data);
      setMovements(movRes.data.data);
      setProducts(prodRes.data.data);
      setWarehouses(whRes.data.data);
      setSuppliers(supRes.data.data);
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    } finally {
      setLoading(false);
    }
  }, [dispatch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleReceive = async (e) => {
    e.preventDefault();
    try {
      await api.post('/inventory/receive', {
        ...recForm,
        supplierId: recForm.supplierId || undefined,
        batchNumber: recForm.batchNumber || undefined,
        expiryDate: recForm.expiryDate || undefined,
        quantity: Number(recForm.quantity),
      });
      dispatch(addToast({ type: 'success', message: 'Stock received & batch recorded' }));
      setReceiveOpen(false);
      loadData();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const handleDispatch = async (e) => {
    e.preventDefault();
    try {
      await api.post('/inventory/dispatch', {
        ...dispForm,
        quantity: Number(dispForm.quantity),
      });
      dispatch(addToast({ type: 'success', message: 'Stock dispatched via ' + dispForm.strategy }));
      setDispatchOpen(false);
      loadData();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const invColumns = [
    {
      key: 'product',
      label: 'Product',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.productId?.name}</p>
          <p className="text-xs font-mono text-slate-400">{r.productId?.sku}</p>
        </div>
      ),
    },
    {
      key: 'warehouse',
      label: 'Warehouse',
      render: (r) => `${r.warehouseId?.name} (${r.warehouseId?.code})`,
    },
    { key: 'onHandQty', label: 'On Hand' },
    { key: 'reservedQty', label: 'Reserved' },
    {
      key: 'availableQty',
      label: 'Available',
      render: (r) => <span className="font-semibold text-teal-700">{r.availableQty}</span>,
    },
    {
      key: 'quarantinedQty',
      label: 'Quarantined',
      render: (r) => <span className="text-rose-600">{r.quarantinedQty}</span>,
    },
  ];

  const movColumns = [
    {
      key: 'createdAt',
      label: 'Timestamp',
      render: (r) => <span className="text-xs">{new Date(r.createdAt).toLocaleString()}</span>,
    },
    { key: 'type', label: 'Movement', render: (r) => <Badge status={r.type} /> },
    { key: 'product', label: 'Product', render: (r) => r.productId?.name },
    {
      key: 'batch',
      label: 'Batch',
      render: (r) => <span className="font-mono text-xs">{r.batchId?.batchNumber || '—'}</span>,
    },
    { key: 'warehouse', label: 'Warehouse', render: (r) => r.warehouseId?.code },
    {
      key: 'quantity',
      label: 'Qty',
      render: (r) => (
        <span className={`font-mono font-semibold ${r.quantity >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
          {r.quantity > 0 ? `+${r.quantity}` : r.quantity}
        </span>
      ),
    },
    { key: 'balanceAfter', label: 'Balance' },
    { key: 'reason', label: 'Reason', render: (r) => <span className="text-xs text-slate-500">{r.reason}</span> },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Inventory &amp; Stock Ledger</h1>
          <p className="text-sm text-slate-500">
            Real-time warehouse stock balances and immutable movement audit ledger.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setReceiveOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-teal-600 text-white text-sm font-medium rounded-lg hover:bg-teal-500"
          >
            <ArrowDownToLine className="w-4 h-4" />
            Receive Stock
          </button>
          <button
            onClick={() => setDispatchOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-navy-900 text-white text-sm font-medium rounded-lg hover:bg-navy-800"
          >
            <ArrowUpFromLine className="w-4 h-4" />
            Dispatch Stock
          </button>
        </div>
      </div>

      <div className="flex gap-2 border-b border-slate-200">
        <button
          onClick={() => setTab('balances')}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            tab === 'balances'
              ? 'border-teal-600 text-teal-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Warehouse Balances
        </button>
        <button
          onClick={() => setTab('ledger')}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            tab === 'ledger'
              ? 'border-teal-600 text-teal-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Immutable Movement Ledger
        </button>
      </div>

      {tab === 'balances' ? (
        <DataTable columns={invColumns} data={inventory} loading={loading} />
      ) : (
        <DataTable columns={movColumns} data={movements} loading={loading} />
      )}

      <Modal open={receiveOpen} onClose={() => setReceiveOpen(false)} title="Receive Stock">
        <form onSubmit={handleReceive} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Product</label>
            <select
              required
              value={recForm.productId}
              onChange={(e) => setRecForm({ ...recForm, productId: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
            >
              <option value="">Select product...</option>
              {products.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.sku})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Warehouse</label>
              <select
                required
                value={recForm.warehouseId}
                onChange={(e) => setRecForm({ ...recForm, warehouseId: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
              >
                <option value="">Select warehouse...</option>
                {warehouses.map((w) => (
                  <option key={w._id} value={w._id}>
                    {w.name} ({w.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Supplier (optional)</label>
              <select
                value={recForm.supplierId}
                onChange={(e) => setRecForm({ ...recForm, supplierId: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
              >
                <option value="">None</option>
                {suppliers.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Quantity</label>
              <input
                type="number"
                min={1}
                required
                value={recForm.quantity}
                onChange={(e) => setRecForm({ ...recForm, quantity: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Batch # (auto)</label>
              <input
                value={recForm.batchNumber}
                onChange={(e) => setRecForm({ ...recForm, batchNumber: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm uppercase font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Expiry Date</label>
              <input
                type="date"
                value={recForm.expiryDate}
                onChange={(e) => setRecForm({ ...recForm, expiryDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
              />
            </div>
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setReceiveOpen(false)} className="px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 bg-teal-600 text-white text-sm font-medium rounded-lg">
              Confirm Receive
            </button>
          </div>
        </form>
      </Modal>

      <Modal open={dispatchOpen} onClose={() => setDispatchOpen(false)} title="Dispatch Stock">
        <form onSubmit={handleDispatch} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Product</label>
            <select
              required
              value={dispForm.productId}
              onChange={(e) => setDispForm({ ...dispForm, productId: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
            >
              <option value="">Select product...</option>
              {products.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.sku})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Warehouse</label>
              <select
                required
                value={dispForm.warehouseId}
                onChange={(e) => setDispForm({ ...dispForm, warehouseId: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
              >
                <option value="">Select warehouse...</option>
                {warehouses.map((w) => (
                  <option key={w._id} value={w._id}>
                    {w.name} ({w.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Allocation</label>
              <select
                value={dispForm.strategy}
                onChange={(e) => setDispForm({ ...dispForm, strategy: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white"
              >
                <option value="FEFO">FEFO (First Expired, First Out)</option>
                <option value="FIFO">FIFO (First In, First Out)</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Quantity</label>
            <input
              type="number"
              min={1}
              required
              value={dispForm.quantity}
              onChange={(e) => setDispForm({ ...dispForm, quantity: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setDispatchOpen(false)} className="px-4 py-2 text-sm">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 bg-navy-900 text-white text-sm font-medium rounded-lg">
              Confirm Dispatch
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
