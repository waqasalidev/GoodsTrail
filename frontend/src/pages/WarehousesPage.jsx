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
  code: '',
  type: 'MAIN',
  description: '',
  line1: '',
  city: '',
  state: '',
  country: '',
  postalCode: '',
  contactPerson: '',
  phone: '',
  email: '',
  status: 'ACTIVE',
};

export function WarehousesPage() {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('warehouses:write');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const { data, isLoading } = useQuery({
    queryKey: ['warehouses', { page, search, statusFilter }],
    queryFn: () =>
      api
        .get('/warehouses', {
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

  const openEdit = (w) => {
    setEditing(w);
    setForm({
      name: w.name || '',
      code: w.code || '',
      type: w.type || 'MAIN',
      description: w.description || '',
      line1: w.address?.line1 || '',
      city: w.address?.city || '',
      state: w.address?.state || '',
      country: w.address?.country || '',
      postalCode: w.address?.postalCode || '',
      contactPerson: w.contactPerson || '',
      phone: w.phone || '',
      email: w.email || '',
      status: w.status || (w.isActive ? 'ACTIVE' : 'INACTIVE'),
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: form.name,
        code: form.code.trim() || undefined,
        type: form.type,
        description: form.description,
        contactPerson: form.contactPerson,
        phone: form.phone,
        email: form.email,
        status: form.status,
        address: {
          line1: form.line1,
          city: form.city,
          state: form.state,
          country: form.country,
          postalCode: form.postalCode,
        },
      };
      if (editing) {
        await api.patch(`/warehouses/${editing._id}`, payload);
        dispatch(addToast({ type: 'success', message: 'Warehouse updated' }));
      } else {
        await api.post('/warehouses', payload);
        dispatch(addToast({ type: 'success', message: 'Warehouse created' }));
      }
      setModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['warehouses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const handleArchive = async () => {
    if (!archiveTarget) return;
    try {
      await api.delete(`/warehouses/${archiveTarget._id}`);
      dispatch(addToast({ type: 'info', message: 'Warehouse archived' }));
      setArchiveTarget(null);
      queryClient.invalidateQueries({ queryKey: ['warehouses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const handleStatusChange = async (warehouse, nextStatus) => {
    try {
      await api.patch(`/warehouses/${warehouse._id}`, {
        status: nextStatus,
        isActive: nextStatus === 'ACTIVE',
      });
      dispatch(addToast({ type: 'success', message: `Warehouse set to ${nextStatus}` }));
      queryClient.invalidateQueries({ queryKey: ['warehouses'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const columns = [
    {
      key: 'code',
      label: 'Code',
      render: (r) => <span className="font-mono text-xs font-semibold text-navy-900 dark:text-teal-400">{r.code}</span>,
    },
    {
      key: 'name',
      label: 'Warehouse Name',
      render: (r) => (
        <Link to={`/warehouses/${r._id}`} className="font-medium hover:text-teal-600">
          {r.name}
        </Link>
      ),
    },
    { key: 'type', label: 'Type' },
    {
      key: 'location',
      label: 'City / Country',
      render: (r) => [r.address?.city, r.address?.country].filter(Boolean).join(', ') || '—',
    },
    { key: 'contactPerson', label: 'Contact', render: (r) => r.contactPerson || '—' },
    {
      key: 'status',
      label: 'Status',
      render: (r) => {
        const currentStatus = r.status || (r.isActive ? 'ACTIVE' : 'INACTIVE');
        return canWrite && !r.isArchived && currentStatus !== 'ARCHIVED' ? (
          <div className="w-28">
            <Select
              aria-label={`Status for ${r.name}`}
              value={currentStatus}
              onChange={(e) => handleStatusChange(r, e.target.value)}
              className="!h-8 !py-1 !text-xs"
            >
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
            </Select>
          </div>
        ) : (
          <Badge status={currentStatus} />
        );
      },
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <Link to={`/warehouses/${r._id}`} className="p-1.5 text-slate-500 hover:text-teal-600" title="View details">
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
        title="Warehouses"
        subtitle="Manage storage facilities, addresses, contacts, and capacity."
        actions={
          canWrite && (
            <Button variant="primary" onClick={openCreate}>
              <Plus className="w-4 h-4" />
              Add Warehouse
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
        searchPlaceholder="Search by name, code, or city..."
        meta={meta}
        onPageChange={setPage}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Warehouse' : 'New Warehouse'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <FormField label="Warehouse Name" required>
                <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </FormField>
            </div>
            <FormField label="Code (auto if blank)">
              <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="uppercase font-mono" />
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Type">
              <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="MAIN">MAIN</option>
                <option value="REGIONAL">REGIONAL</option>
                <option value="COLD_STORAGE">COLD_STORAGE</option>
                <option value="FULFILLMENT">FULFILLMENT</option>
                <option value="TRANSIT">TRANSIT</option>
              </Select>
            </FormField>
            <FormField label="Status">
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
              </Select>
            </FormField>
          </div>

          <FormField label="Address Line">
            <Input value={form.line1} onChange={(e) => setForm({ ...form, line1: e.target.value })} placeholder="123 Logistics Blvd" />
          </FormField>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <FormField label="City"><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></FormField>
            <FormField label="State"><Input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} /></FormField>
            <FormField label="Country"><Input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></FormField>
            <FormField label="Postal Code"><Input value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} /></FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField label="Contact Person"><Input value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} /></FormField>
            <FormField label="Phone"><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></FormField>
            <FormField label="Email"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></FormField>
          </div>

          <FormField label="Description">
            <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} />
          </FormField>

          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent">{editing ? 'Update Warehouse' : 'Create Warehouse'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleArchive}
        title="Archive Warehouse"
        message={`Archive warehouse "${archiveTarget?.name}" (${archiveTarget?.code})? Historical stock movements remain preserved.`}
        confirmLabel="Archive"
      />
    </div>
  );
}
