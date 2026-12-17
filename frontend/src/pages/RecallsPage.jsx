import { useCallback, useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { AlertTriangle } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { addToast } from '../store/uiSlice';
import { DataTable } from '../components/ui/DataTable';
import { Modal } from '../components/ui/Modal';
import { Badge } from '../components/ui/Badge';

export function RecallsPage() {
  const dispatch = useDispatch();
  const [items, setItems] = useState([]);
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({ batchId: '', reason: '', severity: 'CRITICAL' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [recRes, bRes] = await Promise.all([
        api.get('/recalls?limit=50'),
        api.get('/batches?status=ACTIVE&limit=100'),
      ]);
      setItems(recRes.data.data);
      setBatches(bRes.data.data);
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
      await api.post('/recalls', form);
      dispatch(addToast({ type: 'warning', message: 'Batch recall initiated & stock quarantined' }));
      setModalOpen(false);
      setForm({ batchId: '', reason: '', severity: 'CRITICAL' });
      load();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const columns = [
    { key: 'recallNumber', label: 'Recall #', render: (r) => <span className="font-mono text-xs font-semibold text-rose-700">{r.recallNumber}</span> },
    { key: 'batch', label: 'Batch', render: (r) => <span className="font-mono text-xs">{r.batchId?.batchNumber}</span> },
    { key: 'product', label: 'Product', render: (r) => r.productId?.name },
    { key: 'quarantinedQty', label: 'Quarantined' },
    { key: 'dispatchedQty', label: 'Dispatched' },
    { key: 'severity', label: 'Severity', render: (r) => <Badge status={r.severity} /> },
    { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
    { key: 'reason', label: 'Reason', render: (r) => <span className="text-xs text-slate-600">{r.reason}</span> },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Recall Management</h1>
          <p className="text-sm text-slate-500">
            Quarantine affected batches, identify dispatched stock, and notify impacted customers.
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-rose-600 text-white text-sm font-medium rounded-lg hover:bg-rose-700"
        >
          <AlertTriangle className="w-4 h-4" />
          Initiate Recall
        </button>
      </div>

      <DataTable columns={columns} data={items} loading={loading} />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Initiate Batch Recall">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Affected Active Batch</label>
            <select required value={form.batchId} onChange={(e) => setForm({ ...form, batchId: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white">
              <option value="">Select batch...</option>
              {batches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.batchNumber} — {b.productId?.name} ({b.availableQuantity} avail)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Severity</label>
            <select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white">
              <option value="LOW">LOW</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HIGH">HIGH</option>
              <option value="CRITICAL">CRITICAL</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Recall Reason</label>
            <textarea required rows={3} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" placeholder="Describe quality issue, contamination, or compliance reason..." />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="px-4 py-2 bg-rose-600 text-white text-sm font-medium rounded-lg">Quarantine &amp; Recall</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
