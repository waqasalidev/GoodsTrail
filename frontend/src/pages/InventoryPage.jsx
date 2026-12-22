import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  SlidersHorizontal,
  Boxes,
  DollarSign,
  CheckCircle2,
  Lock,
  AlertTriangle,
  PackageX,
} from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useOrgCurrency } from '../hooks/useOrgCurrency';
import { addToast } from '../store/uiSlice';
import {
  DataTable,
  DatePicker,
  Modal,
  Badge,
  Button,
  Input,
  Select,
  Textarea,
  FormField,
  FilterBar,
  StatCard,
} from '../components/ui';
import { PageHeader } from '../layouts/components/PageHeader';
import { ProductStockSpotlight } from '../components/products/ProductStockSpotlight';

const ADJUST_REASONS = [
  { value: 'INITIAL_STOCK', label: 'Initial Stock' },
  { value: 'STOCK_CORRECTION', label: 'Stock Correction' },
  { value: 'DAMAGED_STOCK', label: 'Damaged Stock' },
  { value: 'LOST_STOCK', label: 'Lost Stock' },
  { value: 'FOUND_STOCK', label: 'Found Stock' },
  { value: 'EXPIRED_STOCK', label: 'Expired Stock' },
  { value: 'MANUAL_ADJUSTMENT', label: 'Manual Adjustment' },
];

export function InventoryPage() {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const currency = useOrgCurrency();
  const canReceive = hasPermission('inventory:receive');
  const canDispatch = hasPermission('inventory:dispatch');
  const canAdjust = hasPermission('inventory:adjust');

  const [tab, setTab] = useState('balances');
  const [search, setSearch] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [receiveOpen, setReceiveOpen] = useState(false);
  const [receiving, setReceiving] = useState(false);
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);

  const [recForm, setRecForm] = useState({
    productId: '',
    warehouseId: '',
    supplierId: '',
    batchNumber: '',
    expiryDate: '',
    quantity: 10,
    reason: 'Direct stock receive',
  });

  const [dispForm, setDispForm] = useState({
    productId: '',
    warehouseId: '',
    quantity: 5,
    strategy: 'FEFO',
    reason: 'Direct dispatch',
  });

  const [adjForm, setAdjForm] = useState({
    productId: '',
    warehouseId: '',
    direction: 'INCREASE',
    quantity: 5,
    reason: 'STOCK_CORRECTION',
    notes: '',
  });

  const summaryQuery = useQuery({
    queryKey: ['inventory', 'summary'],
    queryFn: () => api.get('/inventory/summary').then((r) => r.data.data),
  });

  const inventoryQuery = useQuery({
    queryKey: ['inventory', 'list', { page, search, warehouseFilter, statusFilter }],
    queryFn: () =>
      api
        .get('/inventory', {
          params: {
            page,
            limit: 20,
            ...(search ? { search } : {}),
            ...(warehouseFilter ? { warehouseId: warehouseFilter } : {}),
            ...(statusFilter ? { stockStatus: statusFilter } : {}),
          },
        })
        .then((r) => r.data),
  });

  const movementsQuery = useQuery({
    queryKey: ['inventory', 'movements', { page, warehouseFilter }],
    queryFn: () =>
      api
        .get('/inventory/movements', {
          params: {
            page,
            limit: 20,
            ...(warehouseFilter ? { warehouseId: warehouseFilter } : {}),
          },
        })
        .then((r) => r.data),
    enabled: tab === 'ledger',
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

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['inventory'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const handleReceive = async (e) => {
    e.preventDefault();
    if (receiving) return;
    setReceiving(true);
    try {
      await api.post('/inventory/receive', {
        ...recForm,
        supplierId: recForm.supplierId || undefined,
        batchNumber: recForm.batchNumber || undefined,
        expiryDate: recForm.expiryDate || undefined,
        quantity: Number(recForm.quantity),
      });
      dispatch(addToast({ type: 'success', message: 'Stock received & batch recorded' }));
      setReceiveOpen(false);
      invalidateAll();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    } finally {
      setReceiving(false);
    }
  };

  const handleDispatch = async (e) => {
    e.preventDefault();
    try {
      await api.post('/inventory/dispatch', {
        ...dispForm,
        quantity: Number(dispForm.quantity),
      });
      dispatch(addToast({ type: 'success', message: `Stock dispatched via ${dispForm.strategy}` }));
      setDispatchOpen(false);
      invalidateAll();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const handleAdjust = async (e) => {
    e.preventDefault();
    try {
      await api.post('/inventory/adjustments', {
        ...adjForm,
        quantity: Number(adjForm.quantity),
      });
      dispatch(addToast({ type: 'success', message: 'Stock adjustment recorded in ledger' }));
      setAdjustOpen(false);
      setAdjForm({ ...adjForm, notes: '' });
      invalidateAll();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const sum = summaryQuery.data || {};
  const products = productsQuery.data || [];
  const warehouses = warehousesQuery.data || [];
  const suppliers = suppliersQuery.data || [];

  const invColumns = [
    {
      key: 'product',
      label: 'Product',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900 dark:text-slate-100">{r.productId?.name}</p>
          <p className="text-xs font-mono text-slate-400">{r.productId?.sku}</p>
        </div>
      ),
    },
    { key: 'warehouse', label: 'Warehouse', render: (r) => `${r.warehouseId?.name} (${r.warehouseId?.code})` },
    { key: 'onHandQty', label: 'On Hand' },
    { key: 'reservedQty', label: 'Reserved' },
    {
      key: 'availableQty',
      label: 'Available',
      render: (r) => <span className="font-semibold text-teal-600">{r.availableQty}</span>,
    },
    {
      key: 'reorder',
      label: 'Reorder Level',
      render: (r) => r.productId?.reorderLevel ?? r.productId?.minStockLevel ?? 0,
    },
    {
      key: 'stockStatus',
      label: 'Status',
      render: (r) => (
        <Badge
          status={
            r.stockStatus === 'OUT_OF_STOCK'
              ? 'CRITICAL'
              : r.stockStatus === 'LOW_STOCK'
              ? 'WARNING'
              : 'ACTIVE'
          }
        >
          {r.stockStatus}
        </Badge>
      ),
    },
  ];

  const movColumns = [
    {
      key: 'createdAt',
      label: 'Timestamp',
      render: (r) => <span className="text-xs">{new Date(r.createdAt).toLocaleString()}</span>,
    },
    { key: 'type', label: 'Movement', render: (r) => <Badge status={r.type} /> },
    { key: 'product', label: 'Product', render: (r) => r.productId?.name },
    { key: 'warehouse', label: 'Warehouse', render: (r) => r.warehouseId?.code },
    {
      key: 'quantity',
      label: 'Qty',
      render: (r) => (
        <span className={`font-mono font-semibold ${r.quantity >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
          {r.quantity > 0 ? `+${r.quantity}` : r.quantity}
        </span>
      ),
    },
    {
      key: 'beforeAfter',
      label: 'Before → After',
      render: (r) => (
        <span className="font-mono text-xs text-slate-500">
          {r.quantityBefore ?? '—'} → {r.quantityAfter ?? r.balanceAfter}
        </span>
      ),
    },
    {
      key: 'actor',
      label: 'Performed By',
      render: (r) => <span className="text-xs">{r.performedBy?.name || 'System'}</span>,
    },
    { key: 'reason', label: 'Reason', render: (r) => <span className="text-xs text-slate-500">{r.reason}</span> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Inventory &amp; Stock Ledger"
        subtitle="Multi-warehouse stock accounting with atomic adjustments and append-only movement history."
        actions={
          <>
            {canAdjust && (
              <Button variant="outline" size="sm" onClick={() => setAdjustOpen(true)}>
                <SlidersHorizontal className="w-4 h-4" />
                Adjust Stock
              </Button>
            )}
            {canReceive && (
              <Button variant="accent" size="sm" onClick={() => setReceiveOpen(true)}>
                <ArrowDownToLine className="w-4 h-4" />
                Receive Stock
              </Button>
            )}
            {canDispatch && (
              <Button variant="primary" size="sm" onClick={() => setDispatchOpen(true)}>
                <ArrowUpFromLine className="w-4 h-4" />
                Dispatch Stock
              </Button>
            )}
          </>
        }
      />

      {/* Inventory Overview KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard title="Total Units" value={Number(sum.totalUnits || 0).toLocaleString()} icon={Boxes} accent="navy" />
        <StatCard title="Total Value" value={`$${Number(sum.totalValue || 0).toLocaleString()}`} icon={DollarSign} accent="emerald" />
        <StatCard title="Available" value={Number(sum.availableUnits || 0).toLocaleString()} icon={CheckCircle2} accent="teal" />
        <StatCard title="Reserved" value={Number(sum.reservedUnits || 0).toLocaleString()} icon={Lock} accent="navy" />
        <StatCard title="Low Stock" value={sum.lowStockCount ?? 0} icon={AlertTriangle} accent="amber" />
        <StatCard title="Out of Stock" value={sum.outOfStockCount ?? 0} icon={PackageX} accent="rose" />
      </div>

      {products.length > 0 && (
        <ProductStockSpotlight
          products={products}
          currency={currency}
          mode="inventory"
          stats={{
            totalUnits: sum.totalUnits ?? 0,
            lowStockCount: sum.lowStockCount ?? 0,
          }}
          onQuickAction={
            canReceive
              ? (prod) => {
                  setRecForm((prev) => ({ ...prev, productId: prod._id }));
                  setReceiveOpen(true);
                }
              : undefined
          }
        />
      )}

      <FilterBar>
        <div className="w-full sm:w-48">
          <Select
            value={warehouseFilter}
            onChange={(e) => {
              setWarehouseFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Warehouses</option>
            {warehouses.map((w) => (
              <option key={w._id} value={w._id}>{w.name} ({w.code})</option>
            ))}
          </Select>
        </div>
        {tab === 'balances' && (
          <div className="w-full sm:w-44">
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Stock Statuses</option>
              <option value="HEALTHY">HEALTHY</option>
              <option value="LOW_STOCK">LOW_STOCK</option>
              <option value="OUT_OF_STOCK">OUT_OF_STOCK</option>
              <option value="OVERSTOCKED">OVERSTOCKED</option>
            </Select>
          </div>
        )}
      </FilterBar>

      <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800">
        <button
          onClick={() => {
            setTab('balances');
            setPage(1);
          }}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            tab === 'balances' ? 'border-teal-600 text-teal-700 dark:text-teal-400' : 'border-transparent text-slate-500'
          }`}
        >
          Warehouse Balances
        </button>
        <button
          onClick={() => {
            setTab('ledger');
            setPage(1);
          }}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            tab === 'ledger' ? 'border-teal-600 text-teal-700 dark:text-teal-400' : 'border-transparent text-slate-500'
          }`}
        >
          Immutable Movement Ledger
        </button>
      </div>

      {tab === 'balances' ? (
        <DataTable
          columns={invColumns}
          data={inventoryQuery.data?.data || []}
          loading={inventoryQuery.isLoading}
          search={search}
          onSearchChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          searchPlaceholder="Search by product, SKU, or warehouse..."
          meta={inventoryQuery.data?.meta}
          onPageChange={setPage}
        />
      ) : (
        <DataTable
          columns={movColumns}
          data={movementsQuery.data?.data || []}
          loading={movementsQuery.isLoading}
          meta={movementsQuery.data?.meta}
          onPageChange={setPage}
        />
      )}

      {/* Controlled Stock Adjustment Modal */}
      <Modal open={adjustOpen} onClose={() => setAdjustOpen(false)} title="Controlled Stock Adjustment">
        <form onSubmit={handleAdjust} className="space-y-3.5">
          <FormField label="Product" required>
            <Select required value={adjForm.productId} onChange={(e) => setAdjForm({ ...adjForm, productId: e.target.value })}>
              <option value="">Select product...</option>
              {products.map((p) => <option key={p._id} value={p._id}>{p.name} ({p.sku})</option>)}
            </Select>
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Warehouse" required>
              <Select required value={adjForm.warehouseId} onChange={(e) => setAdjForm({ ...adjForm, warehouseId: e.target.value })}>
                <option value="">Select warehouse...</option>
                {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name} ({w.code})</option>)}
              </Select>
            </FormField>
            <FormField label="Direction" required>
              <Select value={adjForm.direction} onChange={(e) => setAdjForm({ ...adjForm, direction: e.target.value })}>
                <option value="INCREASE">Increase (+)</option>
                <option value="DECREASE">Decrease (-)</option>
              </Select>
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Quantity" required>
              <Input type="number" min={1} required value={adjForm.quantity} onChange={(e) => setAdjForm({ ...adjForm, quantity: e.target.value })} />
            </FormField>
            <FormField label="Reason" required>
              <Select value={adjForm.reason} onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })}>
                {ADJUST_REASONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </Select>
            </FormField>
          </div>
          <FormField label="Notes">
            <Textarea value={adjForm.notes} onChange={(e) => setAdjForm({ ...adjForm, notes: e.target.value })} rows={2} placeholder="Audit justification..." />
          </FormField>
          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setAdjustOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent">Submit Adjustment</Button>
          </div>
        </form>
      </Modal>

      {/* Receive Stock Modal */}
      <Modal open={receiveOpen} onClose={() => setReceiveOpen(false)} title="Receive Stock">
        <form onSubmit={handleReceive} className="space-y-3.5">
          <FormField label="Product" required>
            <Select required value={recForm.productId} onChange={(e) => setRecForm({ ...recForm, productId: e.target.value })}>
              <option value="">Select product...</option>
              {products.map((p) => <option key={p._id} value={p._id}>{p.name} ({p.sku})</option>)}
            </Select>
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Warehouse" required>
              <Select required value={recForm.warehouseId} onChange={(e) => setRecForm({ ...recForm, warehouseId: e.target.value })}>
                <option value="">Select warehouse...</option>
                {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name} ({w.code})</option>)}
              </Select>
            </FormField>
            <FormField label="Supplier (optional)">
              <Select value={recForm.supplierId} onChange={(e) => setRecForm({ ...recForm, supplierId: e.target.value })}>
                <option value="">None</option>
                {suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </Select>
            </FormField>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <FormField label="Quantity" required>
              <Input type="number" min={1} required value={recForm.quantity} onChange={(e) => setRecForm({ ...recForm, quantity: e.target.value })} />
            </FormField>
            <FormField label="Batch # (auto)">
              <Input value={recForm.batchNumber} onChange={(e) => setRecForm({ ...recForm, batchNumber: e.target.value })} className="uppercase font-mono" />
            </FormField>
            <FormField label="Expiry Date">
              <DatePicker
                presets="expiry"
                placeholder="Select expiry..."
                value={recForm.expiryDate}
                onChange={(e) => setRecForm({ ...recForm, expiryDate: e.target.value })}
              />
            </FormField>
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setReceiveOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent" disabled={receiving}>
              {receiving ? 'Receiving...' : 'Confirm Receive'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Dispatch Stock Modal */}
      <Modal open={dispatchOpen} onClose={() => setDispatchOpen(false)} title="Dispatch Stock">
        <form onSubmit={handleDispatch} className="space-y-3.5">
          <FormField label="Product" required>
            <Select required value={dispForm.productId} onChange={(e) => setDispForm({ ...dispForm, productId: e.target.value })}>
              <option value="">Select product...</option>
              {products.map((p) => <option key={p._id} value={p._id}>{p.name} ({p.sku})</option>)}
            </Select>
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Warehouse" required>
              <Select required value={dispForm.warehouseId} onChange={(e) => setDispForm({ ...dispForm, warehouseId: e.target.value })}>
                <option value="">Select warehouse...</option>
                {warehouses.map((w) => <option key={w._id} value={w._id}>{w.name} ({w.code})</option>)}
              </Select>
            </FormField>
            <FormField label="Allocation">
              <Select value={dispForm.strategy} onChange={(e) => setDispForm({ ...dispForm, strategy: e.target.value })}>
                <option value="FEFO">FEFO (First Expired, First Out)</option>
                <option value="FIFO">FIFO (First In, First Out)</option>
              </Select>
            </FormField>
          </div>
          <FormField label="Quantity" required>
            <Input type="number" min={1} required value={dispForm.quantity} onChange={(e) => setDispForm({ ...dispForm, quantity: e.target.value })} />
          </FormField>
          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setDispatchOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Confirm Dispatch</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
