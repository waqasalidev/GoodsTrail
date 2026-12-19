import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, QrCode, Archive, ExternalLink, Edit2, Globe } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { addToast } from '../store/uiSlice';
import {
  DataTable,
  Modal,
  QrModal,
  FilterBar,
  Select,
  Badge,
  Button,
  Input,
  Textarea,
  FormField,
  ConfirmDialog,
} from '../components/ui';
import { PageHeader } from '../layouts/components/PageHeader';

const EMPTY_FORM = {
  name: '',
  sku: '',
  barcode: '',
  brand: '',
  categoryId: '',
  unitOfMeasure: 'UNIT',
  reorderLevel: 10,
  maxStockLevel: '',
  unitCost: 0,
  sellingPrice: 0,
  imageUrl: '',
  description: '',
  status: 'ACTIVE',
};

export function ProductsPage() {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const { hasPermission, user } = useAuth();
  const canWrite = hasPermission('products:write');
  const canPublish = ['OWNER', 'ADMIN', 'SUPER_ADMIN'].includes(user?.role);

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [publishedFilter, setPublishedFilter] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [qrData, setQrData] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const categoriesQuery = useQuery({
    queryKey: ['categories-select'],
    queryFn: () => api.get('/categories?limit=100').then((r) => r.data.data || []),
  });

  const productsQuery = useQuery({
    queryKey: ['products', { page, search, categoryId, statusFilter, publishedFilter, lowStockOnly }],
    queryFn: () =>
      api
        .get('/products', {
          params: {
            page,
            limit: 15,
            ...(search ? { search } : {}),
            ...(categoryId ? { categoryId } : {}),
            ...(statusFilter ? { status: statusFilter } : {}),
            ...(publishedFilter ? { isPublished: publishedFilter } : {}),
            ...(lowStockOnly ? { lowStock: 'true' } : {}),
          },
        })
        .then((r) => r.data),
  });

  const items = productsQuery.data?.data || [];
  const meta = productsQuery.data?.meta;
  const categories = categoriesQuery.data || [];

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      name: p.name || '',
      sku: p.sku || '',
      barcode: p.barcode || '',
      brand: p.brand || '',
      categoryId: p.categoryId?._id || p.categoryId || '',
      unitOfMeasure: p.unitOfMeasure || 'UNIT',
      reorderLevel: p.reorderLevel ?? p.minStockLevel ?? 10,
      maxStockLevel: p.maxStockLevel ?? '',
      unitCost: p.unitCost ?? 0,
      sellingPrice: p.sellingPrice ?? 0,
      imageUrl: p.imageUrl || '',
      description: p.description || '',
      status: p.status || 'ACTIVE',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: form.name,
        sku: form.sku.trim() || undefined,
        barcode: form.barcode.trim() || undefined,
        brand: form.brand.trim() || undefined,
        categoryId: form.categoryId || null,
        unitOfMeasure: form.unitOfMeasure,
        reorderLevel: Number(form.reorderLevel),
        minStockLevel: Number(form.reorderLevel),
        maxStockLevel: form.maxStockLevel !== '' ? Number(form.maxStockLevel) : null,
        unitCost: Number(form.unitCost),
        sellingPrice: Number(form.sellingPrice),
        imageUrl: form.imageUrl.trim() || '',
        description: form.description,
        status: form.status,
      };

      if (editing) {
        await api.patch(`/products/${editing._id}`, payload);
        dispatch(addToast({ type: 'success', message: 'Product updated' }));
      } else {
        await api.post('/products', payload);
        dispatch(addToast({ type: 'success', message: 'Product created' }));
      }
      setModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const handleQr = async (id) => {
    try {
      const { data } = await api.get(`/products/${id}/qr`);
      setQrData(data.data);
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const handleTogglePublish = async (p) => {
    try {
      await api.patch(`/products/${p._id}/publish`, { isPublished: !p.isPublished });
      dispatch(addToast({ type: 'success', message: p.isPublished ? 'Product unpublished' : 'Product published to storefront' }));
      queryClient.invalidateQueries({ queryKey: ['products'] });
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const handleArchive = async () => {
    if (!archiveTarget) return;
    try {
      await api.delete(`/products/${archiveTarget._id}`);
      dispatch(addToast({ type: 'info', message: 'Product archived' }));
      setArchiveTarget(null);
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const columns = [
    {
      key: 'sku',
      label: 'SKU',
      render: (r) => <span className="font-mono text-xs font-semibold text-navy-900 dark:text-teal-400">{r.sku}</span>,
    },
    {
      key: 'name',
      label: 'Product',
      render: (r) => (
        <div>
          <Link to={`/products/${r._id}`} className="font-medium text-slate-900 dark:text-slate-100 hover:text-teal-600">
            {r.name}
          </Link>
          {r.brand && <p className="text-[11px] text-slate-400">{r.brand}</p>}
        </div>
      ),
    },
    {
      key: 'category',
      label: 'Category',
      render: (r) => r.categoryId?.name || r.category || 'General',
    },
    {
      key: 'sellingPrice',
      label: 'Cost / Price',
      render: (r) => (
        <span className="text-xs">
          ${r.unitCost} / <strong className="text-slate-800 dark:text-slate-200">${r.sellingPrice}</strong>
        </span>
      ),
    },
    {
      key: 'minStockLevel',
      label: 'Reorder',
      render: (r) => `${r.reorderLevel ?? r.minStockLevel} ${r.unitOfMeasure}`,
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <Badge status={r.status || (r.isArchived ? 'ARCHIVED' : 'ACTIVE')} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <Link
            to={`/products/${r._id}`}
            className="p-1.5 rounded-lg text-slate-500 hover:text-teal-600 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="View details"
          >
            <ExternalLink className="w-4 h-4" />
          </Link>
          <button
            onClick={() => handleQr(r._id)}
            className="p-1.5 rounded-lg text-slate-500 hover:text-navy-900 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="QR Code"
          >
            <QrCode className="w-4 h-4" />
          </button>
          {canPublish && !r.isArchived && (
            <button
              onClick={() => handleTogglePublish(r)}
              className={`p-1.5 rounded-lg ${
                r.isPublished
                  ? 'text-teal-600 bg-teal-50 hover:bg-teal-100'
                  : 'text-slate-400 hover:text-teal-600 hover:bg-slate-100'
              }`}
              title={r.isPublished ? 'Published (click to unpublish)' : 'Hidden (click to publish)'}
            >
              <Globe className="w-4 h-4" />
            </button>
          )}
          {canWrite && (
            <>
              <button
                onClick={() => openEdit(r)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-teal-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Edit"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              {!r.isArchived && (
                <button
                  onClick={() => setArchiveTarget(r)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  title="Archive"
                >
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
        title="Products"
        subtitle="Manage SKUs, barcodes, categories, pricing, and reorder thresholds."
        actions={
          canWrite && (
            <Button variant="primary" onClick={openCreate}>
              <Plus className="w-4 h-4" />
              Add Product
            </Button>
          )
        }
      />

      <FilterBar>
        <div className="w-full sm:w-48">
          <Select
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c._id} value={c._id}>{c.name}</option>
            ))}
          </Select>
        </div>
        <div className="w-full sm:w-40">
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
        <div className="w-full sm:w-40">
          <Select
            value={publishedFilter}
            onChange={(e) => {
              setPublishedFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Visibility</option>
            <option value="true">Published</option>
            <option value="false">Unpublished</option>
          </Select>
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={lowStockOnly}
            onChange={(e) => {
              setLowStockOnly(e.target.checked);
              setPage(1);
            }}
            className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
          />
          Low-stock items only
        </label>
      </FilterBar>

      <DataTable
        columns={columns}
        data={items}
        loading={productsQuery.isLoading}
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Search by name, SKU, or barcode..."
        meta={meta}
        onPageChange={setPage}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Product' : 'Create Product'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <FormField label="Product Name" required>
            <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField label="SKU (auto if blank)">
              <Input
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className="uppercase font-mono"
              />
            </FormField>
            <FormField label="Barcode">
              <Input
                value={form.barcode}
                onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                className="font-mono"
              />
            </FormField>
            <FormField label="Brand">
              <Input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <FormField label="Category">
              <Select
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              >
                <option value="">General</option>
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>{c.name}</option>
                ))}
              </Select>
            </FormField>
            <FormField label="Unit">
              <Input value={form.unitOfMeasure} onChange={(e) => setForm({ ...form, unitOfMeasure: e.target.value })} />
            </FormField>
            <FormField label="Status">
              <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
              </Select>
            </FormField>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <FormField label="Cost ($)">
              <Input type="number" step="0.01" min={0} value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} />
            </FormField>
            <FormField label="Price ($)">
              <Input type="number" step="0.01" min={0} value={form.sellingPrice} onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })} />
            </FormField>
            <FormField label="Reorder Level">
              <Input type="number" min={0} value={form.reorderLevel} onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })} />
            </FormField>
            <FormField label="Max Stock">
              <Input type="number" min={0} value={form.maxStockLevel} onChange={(e) => setForm({ ...form, maxStockLevel: e.target.value })} />
            </FormField>
          </div>

          <FormField label="Product Image URL (optional)">
            <Input type="url" value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="https://..." />
          </FormField>

          <FormField label="Description">
            <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} />
          </FormField>

          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent">{editing ? 'Update Product' : 'Save Product'}</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleArchive}
        title="Archive Product"
        message={`Archive "${archiveTarget?.name}" (${archiveTarget?.sku})? Historical inventory and movement records remain preserved.`}
        confirmLabel="Archive"
      />

      <QrModal open={Boolean(qrData)} onClose={() => setQrData(null)} title="Product QR" qrData={qrData} />
    </div>
  );
}
