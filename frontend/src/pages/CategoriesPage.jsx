import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit2, Trash2 } from 'lucide-react';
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
  ConfirmDialog,
} from '../components/ui';
import { PageHeader } from '../layouts/components/PageHeader';

export function CategoriesPage() {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('products:write');

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [form, setForm] = useState({ name: '', description: '', parentId: '', status: 'ACTIVE' });

  const { data, isLoading } = useQuery({
    queryKey: ['categories', { page, search }],
    queryFn: () => api.get('/categories', { params: { page, search, limit: 20 } }).then((r) => r.data),
  });

  const categories = data?.data || [];
  const meta = data?.meta;

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', description: '', parentId: '', status: 'ACTIVE' });
    setModalOpen(true);
  };

  const openEdit = (cat) => {
    setEditing(cat);
    setForm({
      name: cat.name,
      description: cat.description || '',
      parentId: cat.parentId?._id || cat.parentId || '',
      status: cat.status || 'ACTIVE',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: form.name,
        description: form.description,
        parentId: form.parentId || null,
        status: form.status,
      };
      if (editing) {
        await api.patch(`/categories/${editing._id}`, payload);
        dispatch(addToast({ type: 'success', message: 'Category updated' }));
      } else {
        await api.post('/categories', payload);
        dispatch(addToast({ type: 'success', message: 'Category created' }));
      }
      setModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/categories/${deleteTarget._id}`);
      dispatch(addToast({ type: 'info', message: 'Category deleted' }));
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
      setDeleteTarget(null);
    }
  };

  const handleStatusChange = async (category, nextStatus) => {
    try {
      await api.patch(`/categories/${category._id}`, { status: nextStatus });
      dispatch(addToast({ type: 'success', message: `Category set to ${nextStatus}` }));
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const columns = [
    { key: 'name', label: 'Category Name', render: (r) => <span className="font-medium">{r.name}</span> },
    {
      key: 'parent',
      label: 'Parent Category',
      render: (r) => r.parentId?.name || '—',
    },
    {
      key: 'description',
      label: 'Description',
      render: (r) => <span className="text-xs text-slate-500">{r.description || '—'}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) =>
        canWrite ? (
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
          <Badge status={r.status || 'ACTIVE'} />
        ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) =>
        canWrite ? (
          <div className="flex items-center gap-2">
            <button onClick={() => openEdit(r)} className="p-1.5 text-slate-500 hover:text-teal-600" title="Edit">
              <Edit2 className="w-4 h-4" />
            </button>
            <button onClick={() => setDeleteTarget(r)} className="p-1.5 text-slate-500 hover:text-rose-600" title="Delete">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ) : (
          '—'
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Product Categories"
        subtitle="Organize your catalog with hierarchical categories and safe deletion rules."
        actions={
          canWrite && (
            <Button variant="primary" onClick={openCreate}>
              <Plus className="w-4 h-4" />
              Add Category
            </Button>
          )
        }
      />

      <DataTable
        columns={columns}
        data={categories}
        loading={isLoading}
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Search categories..."
        meta={meta}
        onPageChange={setPage}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Category' : 'Create Category'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <FormField label="Category Name" required>
            <Input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Antibiotics"
            />
          </FormField>
          <FormField label="Parent Category (optional)">
            <Select
              value={form.parentId}
              onChange={(e) => setForm({ ...form, parentId: e.target.value })}
            >
              <option value="">None (Top-level)</option>
              {categories
                .filter((c) => c._id !== editing?._id)
                .map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
            </Select>
          </FormField>
          <FormField label="Status">
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
            </Select>
          </FormField>
          <FormField label="Description">
            <Textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent">Save Category</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Category"
        message={`Delete category "${deleteTarget?.name}"? Categories with active products or sub-categories cannot be deleted.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
