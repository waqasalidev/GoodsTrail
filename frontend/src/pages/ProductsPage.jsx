import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, QrCode, Archive, ExternalLink, Edit2, Globe, LayoutGrid, List, Package } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useOrgCurrency } from '../hooks/useOrgCurrency';
import { formatCurrency, resolveImageUrl } from '../utils/formatters';
import { addToast } from '../store/uiSlice';
import {
  DataTable,
  Modal,
  QrModal,
  FilterBar,
  SearchInput,
  Pagination,
  LoadingState,
  EmptyState,
  ErrorState,
  Select,
  Badge,
  Button,
  Input,
  Textarea,
  FormField,
  ConfirmDialog,
} from '../components/ui';
import { ProductCard } from '../components/products/ProductCard';
import { ProductImageUpload } from '../components/products/ProductImageUpload';
import { ProductStockSpotlight } from '../components/products/ProductStockSpotlight';
import { PageHeader } from '../layouts/components/PageHeader';

const VIEW_MODE_KEY = 'tf_products_view_mode';

const STOCK_BADGE_MAP = {
  IN_STOCK: { label: 'In Stock', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' },
  LOW_STOCK: { label: 'Low Stock', cls: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300' },
  OUT_OF_STOCK: { label: 'Out of Stock', cls: 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300' },
};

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
  imageFileId: null,
  description: '',
  status: 'ACTIVE',
};

export function ProductsPage() {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const { hasPermission, user } = useAuth();
  const currency = useOrgCurrency();
  const canWrite = hasPermission('products:write');
  const canPublish = ['OWNER', 'ADMIN', 'SUPER_ADMIN'].includes(user?.role);
  const canViewCost = user?.role !== 'EMPLOYEE';

  const [viewMode, setViewMode] = useState(() => {
    const saved = localStorage.getItem(VIEW_MODE_KEY);
    return saved === 'table' || saved === 'grid' ? saved : 'grid';
  });

  const [search, setSearch] = useState('');
  const [brandFilter, setBrandFilter] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [stockStatus, setStockStatus] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [publishedFilter, setPublishedFilter] = useState('');
  const [sortOption, setSortOption] = useState('createdAt:desc');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [qrData, setQrData] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [pendingFileIds, setPendingFileIds] = useState([]);
  const [imageUploading, setImageUploading] = useState(false);

  useEffect(() => {
    localStorage.setItem(VIEW_MODE_KEY, viewMode);
  }, [viewMode]);

  const [sortBy, sortOrder] = sortOption.split(':');

  const categoriesQuery = useQuery({
    queryKey: ['categories-select'],
    queryFn: () => api.get('/categories?limit=100').then((r) => r.data.data || []),
  });

  const productsQuery = useQuery({
    queryKey: [
      'products',
      { page, search, brandFilter, categoryId, stockStatus, statusFilter, publishedFilter, sortBy, sortOrder },
    ],
    queryFn: () =>
      api
        .get('/products', {
          params: {
            page,
            limit: viewMode === 'grid' ? 12 : 15,
            sortBy,
            sortOrder,
            ...(search ? { search } : {}),
            ...(brandFilter.trim() ? { brand: brandFilter.trim() } : {}),
            ...(categoryId ? { categoryId } : {}),
            ...(stockStatus ? { stockStatus } : {}),
            ...(statusFilter ? { status: statusFilter } : {}),
            ...(publishedFilter ? { isPublished: publishedFilter } : {}),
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
    setPendingFileIds([]);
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
      imageFileId: p.imageFileId || null,
      description: p.description || '',
      status: p.status || 'ACTIVE',
    });
    setPendingFileIds([]);
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    for (const fileId of pendingFileIds) {
      api.delete(`/files/${fileId}`).catch(() => {});
    }
    setPendingFileIds([]);
    setModalOpen(false);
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
        imageFileId: form.imageFileId || null,
        description: form.description,
        status: form.status,
      };

      if (editing) {
        await api.patch(`/products/${editing._id}`, payload);
        if (editing.imageFileId && editing.imageFileId !== form.imageFileId) {
          api.delete(`/files/${editing.imageFileId}`).catch(() => {});
        }
        dispatch(addToast({ type: 'success', message: 'Product updated' }));
      } else {
        await api.post('/products', payload);
        dispatch(addToast({ type: 'success', message: 'Product created' }));
      }

      for (const fileId of pendingFileIds) {
        if (fileId !== form.imageFileId) {
          api.delete(`/files/${fileId}`).catch(() => {});
        }
      }
      setPendingFileIds([]);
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

  const handleStatusChange = async (product, nextStatus) => {
    try {
      await api.patch(`/products/${product._id}`, { status: nextStatus });
      dispatch(addToast({ type: 'success', message: `Product set to ${nextStatus}` }));
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const handleToggleStatus = (product) => {
    const nextStatus = product.status === 'INACTIVE' ? 'ACTIVE' : 'INACTIVE';
    handleStatusChange(product, nextStatus);
  };

  const columns = [
    {
      key: 'name',
      label: 'Product',
      render: (r) => (
        <div className="flex items-center gap-3 min-w-0">
          {r.imageUrl ? (
            <img
              src={resolveImageUrl(r.imageUrl)}
              alt={r.name}
              className="w-10 h-10 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
          ) : (
            <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 shrink-0">
              <Package className="w-4 h-4" />
            </div>
          )}
          <div className="min-w-0">
            <Link to={`/products/${r._id}`} className="font-medium text-slate-900 dark:text-slate-100 hover:text-teal-600 block truncate">
              {r.name}
            </Link>
            <p className="text-[11px] font-mono text-slate-400 truncate">
              {r.sku}{r.brand ? ` · ${r.brand}` : ''}
            </p>
          </div>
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
      label: canViewCost ? 'Price / Cost' : 'Price',
      render: (r) => (
        <div className="text-xs">
          <strong className="text-slate-800 dark:text-slate-200">{formatCurrency(r.sellingPrice, currency)}</strong>
          {canViewCost && r.unitCost !== undefined && (
            <p className="text-[11px] text-slate-400">Cost: {formatCurrency(r.unitCost, currency)}</p>
          )}
        </div>
      ),
    },
    {
      key: 'availableQty',
      label: 'Stock',
      render: (r) => {
        const sb = STOCK_BADGE_MAP[r.stockStatus] || STOCK_BADGE_MAP.OUT_OF_STOCK;
        return (
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {r.availableQty ?? 0} {r.unitOfMeasure}
            </span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${sb.cls}`}>
              {sb.label}
            </span>
          </div>
        );
      },
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          {canWrite && !r.isArchived ? (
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
            <Badge status={r.status || (r.isArchived ? 'ARCHIVED' : 'ACTIVE')} />
          )}
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
              r.isPublished
                ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300'
                : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
            }`}
          >
            {r.isPublished ? 'Published' : 'Hidden'}
          </span>
        </div>
      ),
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
        subtitle="Manage SKUs, barcodes, categories, pricing, and live stock availability."
        actions={
          <div className="flex items-center gap-2">
            <div
              className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5"
              role="group"
              aria-label="Product view mode"
            >
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-pressed={viewMode === 'grid'}
                aria-label="Grid view"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Grid
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-pressed={viewMode === 'table'}
                aria-label="Table view"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  viewMode === 'table'
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                Table
              </button>
            </div>
            {canWrite && (
              <Button variant="primary" onClick={openCreate}>
                <Plus className="w-4 h-4" />
                Add Product
              </Button>
            )}
          </div>
        }
      />

      {!productsQuery.isLoading && !productsQuery.isError && items.length > 0 && (
        <ProductStockSpotlight
          products={items}
          currency={currency}
          mode="products"
          stats={{
            totalUnits: items.reduce((acc, p) => acc + (p.availableQty ?? 0), 0),
            lowStockCount: items.filter((p) => p.stockStatus === 'LOW_STOCK').length,
          }}
          onQuickAction={canWrite ? openEdit : undefined}
        />
      )}

      <FilterBar>
        <div className="w-full md:flex-1 md:min-w-[260px]">
          <SearchInput
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search name, SKU, or barcode..."
          />
        </div>
        <div className="w-full sm:w-[calc(50%-0.325rem)] md:w-44">
          <Select
            aria-label="Filter by category"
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
        <div className="w-full sm:w-[calc(50%-0.325rem)] md:w-36">
          <Input
            aria-label="Filter by brand"
            value={brandFilter}
            onChange={(e) => {
              setBrandFilter(e.target.value);
              setPage(1);
            }}
            placeholder="Filter brand..."
          />
        </div>
        <div className="w-full sm:w-[calc(50%-0.325rem)] md:w-36">
          <Select
            aria-label="Filter by stock status"
            value={stockStatus}
            onChange={(e) => {
              setStockStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Stock</option>
            <option value="IN_STOCK">In Stock</option>
            <option value="LOW_STOCK">Low Stock</option>
            <option value="OUT_OF_STOCK">Out of Stock</option>
          </Select>
        </div>
        <div className="w-full sm:w-[calc(50%-0.325rem)] md:w-36">
          <Select
            aria-label="Filter by product status"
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
        {canPublish && (
          <div className="w-full sm:w-[calc(50%-0.325rem)] md:w-38">
            <Select
              aria-label="Filter by storefront visibility"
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
        )}
        <div className="w-full sm:w-[calc(50%-0.325rem)] md:w-44">
          <Select
            aria-label="Sort products"
            value={sortOption}
            onChange={(e) => {
              setSortOption(e.target.value);
              setPage(1);
            }}
          >
            <option value="createdAt:desc">Sort: Newest</option>
            <option value="name:asc">Name: A to Z</option>
            <option value="name:desc">Name: Z to A</option>
            <option value="sellingPrice:asc">Price: Low to High</option>
            <option value="sellingPrice:desc">Price: High to Low</option>
            <option value="stock:asc">Stock: Low to High</option>
            <option value="stock:desc">Stock: High to Low</option>
          </Select>
        </div>
      </FilterBar>

      {viewMode === 'grid' ? (
        productsQuery.isLoading ? (
          <LoadingState message="Loading product catalogue..." rows={6} />
        ) : productsQuery.isError ? (
          <ErrorState message={getErrorMessage(productsQuery.error)} onRetry={productsQuery.refetch} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No products found"
            description="Try adjusting your search or filter criteria, or add a new product."
            action={
              canWrite && (
                <Button variant="primary" onClick={openCreate}>
                  <Plus className="w-4 h-4" />
                  Add Product
                </Button>
              )
            }
          />
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {items.map((p) => (
                <ProductCard
                  key={p._id}
                  product={p}
                  currency={currency}
                  canWrite={canWrite}
                  canPublish={canPublish}
                  canViewCost={canViewCost}
                  onEdit={openEdit}
                  onArchive={setArchiveTarget}
                  onQr={handleQr}
                  onTogglePublish={handleTogglePublish}
                  onToggleStatus={handleToggleStatus}
                />
              ))}
            </div>
            {meta && (
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
                <Pagination
                  page={meta.page}
                  totalPages={meta.totalPages}
                  total={meta.total}
                  hasPrev={meta.hasPrev}
                  hasNext={meta.hasNext}
                  onPageChange={setPage}
                />
              </div>
            )}
          </div>
        )
      ) : (
        <DataTable
          columns={columns}
          data={items}
          loading={productsQuery.isLoading}
          meta={meta}
          onPageChange={setPage}
        />
      )}

      <Modal
        open={modalOpen}
        onClose={handleCloseModal}
        title={editing ? 'Edit Product' : 'Create Product'}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* Left column: core fields */}
            <div className="md:col-span-7 space-y-3">
              <FormField label="Product Name" required>
                <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </FormField>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <FormField label="SKU (auto)">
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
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

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <FormField label={`Cost (${currency})`}>
                  <Input type="number" step="0.01" min={0} value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} />
                </FormField>
                <FormField label={`Price (${currency})`}>
                  <Input type="number" step="0.01" min={0} value={form.sellingPrice} onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })} />
                </FormField>
                <FormField label="Reorder Lvl">
                  <Input type="number" min={0} value={form.reorderLevel} onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })} />
                </FormField>
                <FormField label="Max Stock">
                  <Input type="number" min={0} value={form.maxStockLevel} onChange={(e) => setForm({ ...form, maxStockLevel: e.target.value })} />
                </FormField>
              </div>
            </div>

            {/* Right column: image + description */}
            <div className="md:col-span-5 space-y-3">
              <FormField label="Product Image (optional)">
                <ProductImageUpload
                  imageUrl={form.imageUrl}
                  entityId={editing?._id || ''}
                  onUploadingChange={setImageUploading}
                  onUploaded={({ imageUrl, imageFileId }) => {
                    setPendingFileIds((prev) => (imageFileId ? [...prev, imageFileId] : prev));
                    setForm((prev) => ({ ...prev, imageUrl, imageFileId }));
                  }}
                  onRemove={() => setForm((prev) => ({ ...prev, imageUrl: '', imageFileId: null }))}
                />
              </FormField>

              <FormField label="Description">
                <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} />
              </FormField>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={handleCloseModal}>Cancel</Button>
            <Button type="submit" variant="accent" disabled={imageUploading}>
              {imageUploading ? 'Uploading image...' : editing ? 'Update Product' : 'Save Product'}
            </Button>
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
