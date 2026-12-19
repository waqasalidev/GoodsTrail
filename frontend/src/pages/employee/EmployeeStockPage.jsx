import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useDispatch, useSelector } from 'react-redux';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { addToast } from '../../store/uiSlice';

export function EmployeeStockPage() {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const permissions = useSelector((s) => s.auth.user?.permissions || []);
  const canReceive = permissions.includes('inventory:receive');
  const canDispatch = permissions.includes('inventory:dispatch');

  const [mode, setMode] = useState(canReceive ? 'receive' : 'dispatch');
  const [productId, setProductId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [batchNumber, setBatchNumber] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { data: products = [] } = useQuery({
    queryKey: ['employee', 'products-for-stock'],
    queryFn: async () => (await api.get('/employee/products')).data.data || [],
  });

  const { data: warehouses = [] } = useQuery({
    queryKey: ['employee', 'warehouses-for-stock'],
    queryFn: async () => (await api.get('/employee/warehouses')).data.data || [],
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!window.confirm(`Confirm ${mode === 'receive' ? 'receiving' : 'issuing'} ${quantity} units?`)) {
      return;
    }
    setSubmitting(true);
    try {
      const endpoint = mode === 'receive' ? '/inventory/receive' : '/inventory/dispatch';
      await api.post(endpoint, {
        productId,
        warehouseId,
        quantity: Number(quantity),
        ...(mode === 'receive' && batchNumber.trim() ? { batchNumber: batchNumber.trim() } : {}),
        reason: reason.trim() || (mode === 'receive' ? 'Employee stock receipt' : 'Employee stock issue'),
      });
      dispatch(addToast({ type: 'success', message: `Stock ${mode === 'receive' ? 'received' : 'issued'} successfully` }));
      setQuantity(1);
      setBatchNumber('');
      setReason('');
      queryClient.invalidateQueries({ queryKey: ['employee'] });
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    } finally {
      setSubmitting(false);
    }
  };

  if (!canReceive && !canDispatch) {
    return (
      <div className="p-6 bg-white rounded-xl border border-slate-200 text-sm text-slate-600">
        Your account does not have stock receiving or issuing permissions.
      </div>
    );
  }

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Stock Operations</h1>
        <p className="text-sm text-slate-500">Record stock receipts or issues through the immutable movement ledger.</p>
      </div>

      <div className="flex gap-2">
        {canReceive && (
          <button
            type="button"
            onClick={() => setMode('receive')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold ${
              mode === 'receive' ? 'bg-navy-900 text-white' : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            <ArrowDownLeft className="w-4 h-4" /> Receive Stock
          </button>
        )}
        {canDispatch && (
          <button
            type="button"
            onClick={() => setMode('dispatch')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold ${
              mode === 'dispatch' ? 'bg-navy-900 text-white' : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            <ArrowUpRight className="w-4 h-4" /> Issue Stock
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Product</label>
          <select required value={productId} onChange={(e) => setProductId(e.target.value)} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm bg-white">
            <option value="">Select product...</option>
            {products.map((p) => (
              <option key={p._id} value={p._id}>{p.name} ({p.sku}) — {p.availableQty} avail</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Warehouse</label>
          <select required value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm bg-white">
            <option value="">Select warehouse...</option>
            {warehouses.map((w) => (
              <option key={w._id} value={w._id}>{w.name} ({w.code})</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Quantity</label>
            <input type="number" required min={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" />
          </div>
          {mode === 'receive' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Batch Number (Optional)</label>
              <input value={batchNumber} onChange={(e) => setBatchNumber(e.target.value)} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm font-mono" placeholder="Auto if blank" />
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Reason / Reference</label>
          <input value={reason} onChange={(e) => setReason(e.target.value)} className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm" placeholder="e.g. Dock delivery or Floor issue" />
        </div>

        <button type="submit" disabled={submitting} className="w-full py-2.5 bg-teal-600 text-white text-sm font-semibold rounded-lg hover:bg-teal-500 disabled:opacity-50">
          {submitting ? 'Processing...' : mode === 'receive' ? 'Confirm Stock Receipt' : 'Confirm Stock Issue'}
        </button>
      </form>
    </div>
  );
}
