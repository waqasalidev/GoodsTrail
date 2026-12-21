import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Package, Eye, Warehouse } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { useOrgCurrency } from '../../hooks/useOrgCurrency';
import { formatCurrency, resolveProductImage } from '../../utils/formatters';
import {
  FilterBar,
  SearchInput,
  Select,
  Input,
  Pagination,
  LoadingState,
  EmptyState,
  ErrorState,
} from '../../components/ui';

const STATUS_BADGES = {
  IN_STOCK: {
    label: 'In Stock',
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  },
  LOW_STOCK: {
    label: 'Low Stock',
    cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  },
  OUT_OF_STOCK: {
    label: 'Out of Stock',
    cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
  },
};

function EmployeeProductCard({ product, currency }) {
  const [imgError, setImgError] = useState(false);
  const badge = STATUS_BADGES[product.stockStatus] || STATUS_BADGES.OUT_OF_STOCK;
  const whCount = product.warehouseStock?.length || 0;

  return (
    <article
      data-testid={`employee-product-card-${product.sku}`}
      className="group bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden hover:border-teal-500/70 hover:-translate-y-0.5 hover:shadow-lg transition-all duration-200 flex flex-col"
    >
      <Link
        to={`/employee/products/${product._id}`}
        className="relative aspect-[4/3] bg-slate-100 dark:bg-slate-800/70 flex items-center justify-center overflow-hidden"
      >
        {resolveProductImage(product) && !imgError ? (
          <img
            src={resolveProductImage(product)}
            alt={product.name}
            onError={() => setImgError(true)}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
        ) : (
          <div className="flex flex-col items-center gap-1.5 text-slate-300 dark:text-slate-600">
            <Package className="w-10 h-10" />
            <span className="text-[11px] font-medium text-slate-400">No Image</span>
          </div>
        )}
        <span className={`absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badge.cls}`}>
          {badge.label}
        </span>
      </Link>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-600 dark:text-teal-400 truncate">
            {product.category || 'General'}
            {product.brand ? ` · ${product.brand}` : ''}
          </p>
          <Link
            to={`/employee/products/${product._id}`}
            className="block font-semibold text-sm text-slate-900 dark:text-slate-100 hover:text-teal-600 line-clamp-2"
          >
            {product.name}
          </Link>
          <p className="text-xs font-mono text-slate-500 truncate">SKU: {product.sku}</p>
        </div>

        <div className="space-y-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <p className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {formatCurrency(product.sellingPrice, currency)}
              </p>
              <p className="text-[11px] text-slate-400">per {product.unitOfMeasure || 'UNIT'}</p>
            </div>
            <div className="text-right">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                {product.availableQty ?? 0} {product.unitOfMeasure || 'UNIT'}
              </p>
              <p className="text-[11px] text-slate-400 inline-flex items-center gap-1 justify-end">
                <Warehouse className="w-3 h-3" />
                {whCount} {whCount === 1 ? 'warehouse' : 'warehouses'}
              </p>
            </div>
          </div>

          <Link
            to={`/employee/products/${product._id}`}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-teal-50 hover:text-teal-700 dark:hover:bg-teal-950/40 dark:hover:text-teal-300 transition-colors"
          >
            <Eye className="w-3.5 h-3.5" />
            View Details & Stock
          </Link>
        </div>
      </div>
    </article>
  );
}

export function EmployeeProductsPage() {
  const currency = useOrgCurrency();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [brand, setBrand] = useState('');
  const [stockStatus, setStockStatus] = useState('');
  const [sortOption, setSortOption] = useState('name:asc');
  const [page, setPage] = useState(1);

  const [sortBy, sortOrder] = sortOption.split(':');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['employee', 'products', { search, category, brand, stockStatus, sortBy, sortOrder, page }],
    queryFn: async () => {
      const params = {
        page,
        limit: 12,
        sortBy,
        sortOrder,
      };
      if (search.trim()) params.search = search.trim();
      if (category) params.category = category;
      if (brand.trim()) params.brand = brand.trim();
      if (stockStatus) params.stockStatus = stockStatus;
      const res = await api.get('/employee/products', { params });
      return res.data;
    },
  });

  const products = data?.data || [];
  const meta = data?.meta;
  const categories = meta?.categories || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Product Catalogue</h1>
        <p className="text-sm text-slate-500">
          Search by product name, SKU, or barcode to check live availability across your assigned warehouses.
        </p>
      </div>

      <FilterBar>
        <div className="w-full sm:w-64">
          <SearchInput
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search name, SKU, or barcode..."
          />
        </div>
        <div className="w-full sm:w-44">
          <Select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </Select>
        </div>
        <div className="w-full sm:w-36">
          <Input
            aria-label="Filter by brand"
            value={brand}
            onChange={(e) => {
              setBrand(e.target.value);
              setPage(1);
            }}
            placeholder="Filter brand..."
          />
        </div>
        <div className="w-full sm:w-40">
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
        <div className="w-full sm:w-44">
          <Select
            aria-label="Sort products"
            value={sortOption}
            onChange={(e) => {
              setSortOption(e.target.value);
              setPage(1);
            }}
          >
            <option value="name:asc">Name: A to Z</option>
            <option value="name:desc">Name: Z to A</option>
            <option value="stock:desc">Stock: High to Low</option>
            <option value="stock:asc">Stock: Low to High</option>
            <option value="sellingPrice:asc">Price: Low to High</option>
            <option value="sellingPrice:desc">Price: High to Low</option>
            <option value="createdAt:desc">Newest First</option>
          </Select>
        </div>
      </FilterBar>

      {isLoading ? (
        <LoadingState message="Loading product catalogue..." rows={6} />
      ) : isError ? (
        <ErrorState message={getErrorMessage(error)} onRetry={refetch} />
      ) : products.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No matching products"
          description="Try adjusting your search or filter criteria."
        />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {products.map((p) => (
              <EmployeeProductCard key={p._id} product={p} currency={currency} />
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
      )}
    </div>
  );
}
