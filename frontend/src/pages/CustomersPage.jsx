import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, ExternalLink, Edit2, Archive } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { addToast } from '../store/uiSlice';
import {
  DataTable,
  Modal,
  Badge,
  Button,
  Input,
  Select,
  FormField,
  ConfirmDialog,
} from '../components/ui';
import { PageHeader } from '../layouts/components/PageHeader';

const EMPTY_FORM = { name: '', company: '', email: '', phone: '', notes: '' };

export function CustomersPage() {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('customers:write');

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const { data, isLoading } = useQuery({
    queryKey: ['customers', { page, search }],
    queryFn: () =>
      api.get('/customers', { params: { page, limit: 15, search } }).then((r) => r.data),
  });

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (c) => {
    setEditing(c);
    setForm({
      name: c.name || '',
      company: c.company || '',
      email: c.email || '',
      phone: c.phone || '',
      notes: c.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.patch(`/customers/${editing._id}`, form);
        dispatch(addToast({ type: 'success', message: 'Customer updated' }));
      } else {
        await api.post('/customers', form);
        dispatch(addToast({ type: 'success', message: 'Customer created' }));
      }
      setModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['customers'] });
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const handleArchive = async () => {
    if (!archiveTarget) return;
    try {
      await api.delete(`/customers/${archiveTarget._id}`);
      dispatch(addToast({ type: 'info', message: 'Customer archived' }));
      setArchiveTarget(null);
      queryClient.invalidateQueries({ queryKey: ['customers'] });
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const handleStatusChange = async (customer, nextStatus) => {
    try {
      await api.patch(`/customers/${customer._id}`, { status: nextStatus });
      dispatch(addToast({ type: 'success', message: `Customer set to ${nextStatus}` }));
      queryClient.invalidateQueries({ queryKey: ['customers'] });
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Customer Name',
      render: (r) => (
        <Link to={`/customers/${r._id}`} className="font-medium hover:text-teal-600">
          {r.name}
        </Link>
      ),
    },
    { key: 'company', label: 'Company', render: (r) => r.company || '—' },
    { key: 'email', label: 'Email', render: (r) => r.email || '—' },
    { key: 'phone', label: 'Phone', render: (r) => r.phone || '—' },
    {
      key: 'status',
      label: 'Status',
      render: (r) =>
        canWrite && !r.isArchived && r.status !== 'ARCHIVED' ? (
          <div className="w-28">
            <Select
              aria-label={`Status for ${r.name}`}
              value={r.status || 'ACTIVE'}
              onChange={(e) => handleStatusChange(r, e.target.value)}
              className="!h-8 !py-1 !text-xs"
            >
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
            </Select>
          </div>
        ) : (
          <Badge status={r.status} />
        ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <Link to={`/customers/${r._id}`} className="p-1.5 text-slate-500 hover:text-teal-600" title="View details">
            <ExternalLink className="w-4 h-4" />
          </Link>
          {canWrite && (
            <>
              <button onClick={() => openEdit(r)} className="p-1.5 text-slate-500 hover:text-teal-600" title="Edit">
                <Edit2 className="w-4 h-4" />
              </button>
              <button onClick={() => setArchiveTarget(r)} className="p-1.5 text-slate-500 hover:text-rose-600" title="Archive">
                <Archive className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customers"
        subtitle="Manage customer accounts and downstream sales order history."
        actions={
          canWrite && (
            <Button variant="primary" onClick={openCreate}>
              <Plus className="w-4 h-4" />
              Add Customer
            </Button>
          )
        }
      />

      <DataTable
        columns={columns}
        data={data?.data || []}
        loading={isLoading}
        search={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        meta={data?.meta}
        onPageChange={setPage}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Customer' : 'Add Customer'}>
        <form onSubmit={handleSave} className="space-y-3.5">
          <FormField label="Name" required><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></FormField>
          <FormField label="Company"><Input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} /></FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Email"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></FormField>
            <FormField label="Phone"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></FormField>
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent">{editing ? 'Update' : 'Save Customer'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleArchive}
        title="Archive Customer"
        message={`Archive customer "${archiveTarget?.name}"? Historical sales orders remain preserved.`}
        confirmLabel="Archive"
      />
    </div>
  );
}
