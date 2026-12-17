import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Eye } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { addToast } from '../store/uiSlice';
import {
  DataTable,
  Modal,
  Badge,
  Button,
  Input,
  Select,
  Textarea,
  FormField,
} from '../components/ui';
import { PageHeader } from '../layouts/components/PageHeader';

export function RecallsPage() {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    batchId: '',
    reason: '',
    severity: 'CRITICAL',
    status: 'ACTIVE',
  });

  const recallsQuery = useQuery({
    queryKey: ['recalls', { page }],
    queryFn: () => api.get('/recalls', { params: { page, limit: 20 } }).then((r) => r.data),
  });

  const batchesQuery = useQuery({
    queryKey: ['batches-active-select'],
    queryFn: () => api.get('/batches?status=ACTIVE&limit=100').then((r) => r.data.data || []),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['recalls'] });
    queryClient.invalidateQueries({ queryKey: ['batches'] });
    queryClient.invalidateQueries({ queryKey: ['inventory'] });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/recalls', form);
      dispatch(
        addToast({
          type: form.status === 'DRAFT' ? 'info' : 'warning',
          message:
            form.status === 'DRAFT'
              ? 'Draft recall saved'
              : 'Batch recall activated & stock quarantined',
        })
      );
      setModalOpen(false);
      setForm({ title: '', batchId: '', reason: '', severity: 'CRITICAL', status: 'ACTIVE' });
      invalidate();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const triggerAction = async (id, action, label) => {
    try {
      await api.post(`/recalls/${id}/${action}`);
      dispatch(addToast({ type: 'info', message: `Recall ${label}` }));
      invalidate();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const columns = [
    {
      key: 'recallNumber',
      label: 'Recall #',
      render: (r) => (
        <Link to={`/recalls/${r._id}`} className="font-mono text-xs font-semibold text-rose-600 hover:underline">
          {r.recallNumber}
        </Link>
      ),
    },
    { key: 'batch', label: 'Batch', render: (r) => <span className="font-mono text-xs">{r.batchId?.batchNumber}</span> },
    { key: 'product', label: 'Product', render: (r) => r.productId?.name },
    { key: 'quarantinedQty', label: 'Quarantined' },
    { key: 'dispatchedQty', label: 'Dispatched' },
    { key: 'severity', label: 'Severity', render: (r) => <Badge status={r.severity} /> },
    { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
    {
      key: 'actions',
      label: 'Workflow',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <Link to={`/recalls/${r._id}`} className="p-1.5 text-slate-500 hover:text-teal-600" title="Investigate">
            <Eye className="w-4 h-4" />
          </Link>
          {r.status === 'DRAFT' && (
            <button onClick={() => triggerAction(r._id, 'activate', 'activated')} className="px-2 py-1 text-xs bg-rose-600 text-white rounded font-medium">
              Activate
            </button>
          )}
          {['ACTIVE', 'INITIATED', 'IN_PROGRESS'].includes(r.status) && (
            <button onClick={() => triggerAction(r._id, 'resolve', 'resolved')} className="px-2 py-1 text-xs bg-emerald-50 text-emerald-700 rounded font-medium">
              Resolve
            </button>
          )}
          {['DRAFT', 'ACTIVE', 'INITIATED'].includes(r.status) && (
            <button onClick={() => triggerAction(r._id, 'cancel', 'cancelled')} className="px-2 py-1 text-xs text-slate-500 hover:underline">
              Cancel
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Recall Management"
        subtitle="Quarantine affected batches, investigate exposure, and track recall resolution."
        actions={
          <Button variant="danger" onClick={() => setModalOpen(true)}>
            <AlertTriangle className="w-4 h-4" />
            Initiate Recall
          </Button>
        }
      />

      <DataTable
        columns={columns}
        data={recallsQuery.data?.data || []}
        loading={recallsQuery.isLoading}
        meta={recallsQuery.data?.meta}
        onPageChange={setPage}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Initiate Batch Recall">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <FormField label="Recall Title">
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Lot Contamination Hold" />
          </FormField>
          <FormField label="Affected Active Batch" required>
            <Select required value={form.batchId} onChange={(e) => setForm({ ...form, batchId: e.target.value })}>
              <option value="">Select batch...</option>
              {(batchesQuery.data || []).map((b) => (
                <option key={b._id} value={b._id}>
                  {b.batchNumber} — {b.productId?.name} ({b.availableQuantity} avail)
                </option>
              ))}
            </Select>
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Severity">
              <Select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })}>
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="CRITICAL">CRITICAL</option>
              </Select>
            </FormField>
            <FormField label="Initial Mode">
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="ACTIVE">Activate &amp; Quarantine Immediately</option>
                <option value="DRAFT">Save as Draft</option>
              </Select>
            </FormField>
          </div>
          <FormField label="Recall Reason" required>
            <Textarea required rows={3} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
          </FormField>
          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="danger">Submit Recall</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
