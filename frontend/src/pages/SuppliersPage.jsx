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
  Textarea,
  FormField,
  FilterBar,
  ConfirmDialog,
} from '../components/ui';
import { PageHeader } from '../layouts/components/PageHeader';

const EMPTY_FORM = {
  name: '',
  contactName: '',
  email: '',
  phone: '',
  website: '',
  taxId: '',
  paymentTerms: 'Net 30',
  leadTimeDays: 7,
  city: '',
  country: '',
  status: 'ACTIVE',
  notes: '',
};

export function SuppliersPage() {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('suppliers:write');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const { data, isLoading } = useQuery({
    queryKey: ['suppliers', { page, search, statusFilter }],
    queryFn: () =>
      api
        .get('/suppliers', {
          params: {
            page,
            limit: 15,
            ...(search ? { search } : {}),
            ...(statusFilter ? { status: statusFilter } : {}),
          },
        })
        .then((r) => r.data),
  });

  const items = data?.data || [];
  const meta = data?.meta;

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (s) => {
    setEditing(s);
    setForm({
      name: s.name || '',
      contactName: s.contactName || '',
      email: s.email || '',
      phone: s.phone || '',
      website: s.website || '',
      taxId: s.taxId || '',
      paymentTerms: s.paymentTerms || 'Net 30',
      leadTimeDays: s.leadTimeDays ?? 7,
      city: s.address?.city || '',
      country: s.address?.country || '',
      status: s.status || 'ACTIVE',
      notes: s.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const parsedLead = Number(form.leadTimeDays);
      const payload = {
        name: form.name.trim(),
        contactName: form.contactName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        website: form.website.trim(),
        taxId: form.taxId.trim(),
        paymentTerms: form.paymentTerms.trim() || 'Net 30',
        leadTimeDays: Number.isFinite(parsedLead) && parsedLead >= 0 ? parsedLead : 7,
        status: form.status,
        notes: form.notes,
        address: { city: form.city.trim(), country: form.country.trim() },
      };
      if (editing) {
        await api.patch(`/suppliers/${editing._id}`, payload);
        dispatch(addToast({ type: 'success', message: 'Supplier updated' }));
      } else {
        await api.post('/suppliers', payload);
        dispatch(addToast({ type: 'success', message: 'Supplier created' }));
      }
      setModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!archiveTarget) return;
    try {
      await api.delete(`/suppliers/${archiveTarget._id}`);
      dispatch(addToast({ type: 'info', message: 'Supplier archived' }));
      setArchiveTarget(null);
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const handleStatusChange = async (supplier, nextStatus) => {
    try {
      await api.patch(`/suppliers/${supplier._id}`, { status: nextStatus });
      dispatch(addToast({ type: 'success', message: `Supplier set to ${nextStatus}` }));
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Supplier Name',
      render: (r) => (
        <Link to={`/suppliers/${r._id}`} className="font-medium hover:text-teal-600">
          {r.name}
        </Link>
      ),
    },
    { key: 'contactName', label: 'Contact', render: (r) => r.contactName || '—' },
    { key: 'email', label: 'Email', render: (r) => r.email || '—' },
    { key: 'paymentTerms', label: 'Terms', render: (r) => r.paymentTerms || 'Net 30' },
    { key: 'leadTimeDays', label: 'Lead Time', render: (r) => `${r.leadTimeDays} days` },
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
              <option value="BLOCKED">BLOCKED</option>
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
          <Link to={`/suppliers/${r._id}`} className="p-1.5 text-slate-500 hover:text-teal-600" title="View details">
            <ExternalLink className="w-4 h-4" />
          </Link>
          {canWrite && (
            <>
              <button onClick={() => openEdit(r)} className="p-1.5 text-slate-500 hover:text-teal-600" title="Edit">
                <Edit2 className="w-4 h-4" />
              </button>
              {!r.isArchived && (
                <button onClick={() => setArchiveTarget(r)} className="p-1.5 text-slate-500 hover:text-rose-600" title="Archive">
                  <Archive className="w-4 h-4" />
                </button>
              )}
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Suppliers"
        subtitle="Manage vendor profiles, payment terms, lead times, and purchase history."
        actions={
          canWrite && (
            <Button variant="primary" onClick={openCreate}>
              <Plus className="w-4 h-4" />
              Add Supplier
            </Button>
          )
        }
      />

      <FilterBar>
        <div className="w-full sm:w-44">
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Active Only</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="INACTIVE">INACTIVE</option>
            <option value="BLOCKED">BLOCKED</option>
            <option value="ARCHIVED">ARCHIVED</option>
          </Select>
        </div>
      </FilterBar>

      <DataTable
        columns={columns}
        data={items}
        loading={isLoading}
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Search suppliers by name, contact, or email..."
        meta={meta}
        onPageChange={setPage}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Supplier' : 'Add Supplier'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <FormField label="Company Name" required>
            <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField label="Contact Person"><Input value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} /></FormField>
            <FormField label="Email"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></FormField>
            <FormField label="Phone"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></FormField>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField label="Website"><Input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></FormField>
            <FormField label="Tax ID"><Input value={form.taxId} onChange={(e) => setForm({ ...form, taxId: e.target.value })} /></FormField>
            <FormField label="Payment Terms"><Input value={form.paymentTerms} onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })} /></FormField>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            <FormField label="City"><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></FormField>
            <FormField label="Country"><Input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></FormField>
            <FormField label="Lead Time (Days)"><Input type="number" min={0} value={form.leadTimeDays} onChange={(e) => setForm({ ...form, leadTimeDays: e.target.value })} /></FormField>
            <FormField label="Status">
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
                <option value="BLOCKED">BLOCKED</option>
              </Select>
            </FormField>
          </div>
          <FormField label="Notes"><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} /></FormField>

          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent" loading={saving}>
              {editing ? 'Update Supplier' : 'Save Supplier'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleArchive}
        title="Archive Supplier"
        message={`Archive supplier "${archiveTarget?.name}"? Historical purchase order references remain preserved.`}
        confirmLabel="Archive"
      />
    </div>
  );
}
