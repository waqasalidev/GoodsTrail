import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, QrCode, GitBranch, ShieldAlert } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { addToast } from '../store/uiSlice';
import {
  DataTable,
  Modal,
  QrModal,
  Badge,
  Button,
  Input,
  DatePicker,
  Select,
  FormField,
} from '../components/ui';
import { PageHeader } from '../layouts/components/PageHeader';

export function BatchesPage() {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('batches:write');

  const [tab, setTab] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [qrData, setQrData] = useState(null);

  const [form, setForm] = useState({
    batchNumber: '',
    productId: '',
    warehouseId: '',
    supplierId: '',
    quantity: 50,
    manufacturingDate: '',
    expiryDate: '',
  });

  const batchesQuery = useQuery({
    queryKey: ['batches', { tab, page, search }],
    queryFn: () => {
      if (tab === 'expiring30') return api.get('/batches/expiring?days=30').then((r) => r.data);
      if (tab === 'expiring7') return api.get('/batches/expiring?days=7').then((r) => r.data);
      if (tab === 'expired') return api.get('/batches/expired').then((r) => r.data);
      return api
        .get('/batches', {
          params: {
            page,
            limit: 20,
            ...(search ? { search } : {}),
            ...(tab === 'quarantined' ? { status: 'QUARANTINED' } : {}),
          },
        })
        .then((r) => r.data);
    },
  });

  const productsQuery = useQuery({
    queryKey: ['products-select'],
    queryFn: () => api.get('/products?limit=100').then((r) => r.data.data || []),
  });

  const warehousesQuery = useQuery({
    queryKey: ['warehouses-select'],
    queryFn: () => api.get('/warehouses?limit=100').then((r) => r.data.data || []),
  });

  const suppliersQuery = useQuery({
    queryKey: ['suppliers-select'],
    queryFn: () => api.get('/suppliers?limit=100').then((r) => r.data.data || []),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['batches'] });
    queryClient.invalidateQueries({ queryKey: ['inventory'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/batches', {
        ...form,
        supplierId: form.supplierId || undefined,
        manufacturingDate: form.manufacturingDate || undefined,
        expiryDate: form.expiryDate || undefined,
        quantity: Number(form.quantity),
      });
      dispatch(addToast({ type: 'success', message: 'Batch created & received into inventory' }));
      setModalOpen(false);
      setForm({ batchNumber: '', productId: '', warehouseId: '', supplierId: '', quantity: 50, manufacturingDate: '', expiryDate: '' });
      invalidate();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const handleStatusToggle = async (batch, status) => {
    try {
      await api.patch(`/batches/${batch._id}/status`, { status });
      dispatch(addToast({ type: 'info', message: `Batch marked ${status}` }));
      invalidate();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const columns = [
    {
      key: 'batchNumber',
      label: 'Batch #',
      render: (r) => (
        <Link to={`/batches/${r._id}`} className="font-mono text-xs font-semibold text-navy-900 dark:text-teal-400 hover:underline">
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
          <strong className="text-teal-600">{r.availableQuantity}</strong> / {r.initialQuantity}
        </span>
      ),
    },
    {
      key: 'expiryDate',
      label: 'Expiry',
      render: (r) => (r.expiryDate ? new Date(r.expiryDate).toLocaleDateString() : '—'),
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <Badge status={r.effectiveStatus || r.status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <Link to={`/traceability?batchId=${r._id}`} className="p-1.5 text-slate-500 hover:text-teal-600" title="Traceability">
            <GitBranch className="w-4 h-4" />
          </Link>
          <button
            onClick={() => api.get(`/batches/${r._id}/qr`).then((res) => setQrData(res.data.data))}
            className="p-1.5 text-slate-500 hover:text-navy-900"
            title="QR Code"
          >
            <QrCode className="w-4 h-4" />
          </button>
          {canWrite && r.status === 'ACTIVE' && (
            <button
              onClick={() => handleStatusToggle(r, 'QUARANTINED')}
              className="p-1.5 text-slate-500 hover:text-amber-600"
              title="Quarantine batch"
            >
              <ShieldAlert className="w-4 h-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  const tabs = [
    { id: 'all', label: 'All Batches' },
    { id: 'expiring30', label: 'Expiring (30d)' },
    { id: 'expiring7', label: 'Expiring (7d)' },
    { id: 'expired', label: 'Expired' },
    { id: 'quarantined', label: 'Quarantined' },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Batch Tracking &amp; Expiry Control"
        subtitle="Lot-level inventory, FEFO expiry alerts, quarantine control, and QR labeling."
        actions={
          canWrite && (
            <Button variant="primary" onClick={() => setModalOpen(true)}>
              <Plus className="w-4 h-4" />
              Create Batch
            </Button>
          )
        }
      />

      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setTab(t.id);
              setPage(1);
            }}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              tab === t.id
                ? 'border-teal-600 text-teal-700 dark:text-teal-400'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <DataTable
        columns={columns}
        data={batchesQuery.data?.data || []}
        loading={batchesQuery.isLoading}
        search={tab === 'all' ? search : undefined}
        onSearchChange={
          tab === 'all'
            ? (v) => {
                setSearch(v);
                setPage(1);
              }
            : undefined
        }
        searchPlaceholder="Search batch number..."
        meta={batchesQuery.data?.meta}
        onPageChange={setPage}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create New Batch">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <FormField label="Batch Number" required>
            <Input
              required
              value={form.batchNumber}
              onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
              placeholder="BCH-2026-001"
              className="uppercase font-mono"
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Product" required>
              <Select required value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })}>
                <option value="">Select product...</option>
                {(productsQuery.data || []).map((p) => <option key={p._id} value={p._id}>{p.name} ({p.sku})</option>)}
              </Select>
            </FormField>
            <FormField label="Warehouse" required>
              <Select required value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}>
                <option value="">Select warehouse...</option>
                {(warehousesQuery.data || []).map((w) => <option key={w._id} value={w._id}>{w.name} ({w.code})</option>)}
              </Select>
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Supplier (optional)">
              <Select value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}>
                <option value="">None</option>
                {(suppliersQuery.data || []).map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </Select>
            </FormField>
            <FormField label="Initial Quantity" required>
              <Input type="number" min={1} required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
            </FormField>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Manufacturing Date">
              <DatePicker
                presets="manufacturing"
                placeholder="Select mfg date..."
                value={form.manufacturingDate}
                onChange={(e) => setForm({ ...form, manufacturingDate: e.target.value })}
              />
            </FormField>
            <FormField label="Expiry Date">
              <DatePicker
                presets="expiry"
                placeholder="Select expiry date..."
                value={form.expiryDate}
                onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
              />
            </FormField>
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent">Create Batch</Button>
          </div>
        </form>
      </Modal>

      <QrModal open={Boolean(qrData)} onClose={() => setQrData(null)} title="Batch QR" qrData={qrData} />
    </div>
  );
}
