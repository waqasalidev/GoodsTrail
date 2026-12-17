import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Eye } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { addToast } from '../store/uiSlice';
import {
  DataTable,
  Modal,
  Drawer,
  Badge,
  Button,
  Input,
  Select,
  FormField,
} from '../components/ui';
import { PageHeader } from '../layouts/components/PageHeader';

export function SalesOrdersPage() {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [detailSo, setDetailSo] = useState(null);
  const [fulfillSo, setFulfillSo] = useState(null);
  const [fulfillQty, setFulfillQty] = useState(0);

  const [form, setForm] = useState({
    customerId: '',
    warehouseId: '',
    productId: '',
    quantity: 10,
    unitPrice: 25,
    allocationStrategy: 'FIFO',
  });

  const sosQuery = useQuery({
    queryKey: ['sales-orders', { page, statusFilter }],
    queryFn: () =>
      api
        .get('/sales-orders', {
          params: { page, limit: 20, ...(statusFilter ? { status: statusFilter } : {}) },
        })
        .then((r) => r.data),
  });

  const customersQuery = useQuery({
    queryKey: ['customers-select'],
    queryFn: () => api.get('/customers?limit=100').then((r) => r.data.data || []),
  });

  const warehousesQuery = useQuery({
    queryKey: ['warehouses-select'],
    queryFn: () => api.get('/warehouses?limit=100').then((r) => r.data.data || []),
  });

  const productsQuery = useQuery({
    queryKey: ['products-select'],
    queryFn: () => api.get('/products?limit=100').then((r) => r.data.data || []),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['sales-orders'] });
    queryClient.invalidateQueries({ queryKey: ['inventory'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/sales-orders', {
        customerId: form.customerId,
        warehouseId: form.warehouseId,
        allocationStrategy: form.allocationStrategy,
        items: [
          {
            productId: form.productId,
            quantity: Number(form.quantity),
            unitPrice: Number(form.unitPrice),
          },
        ],
      });
      dispatch(addToast({ type: 'success', message: 'Sales order created' }));
      setModalOpen(false);
      invalidate();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const triggerAction = async (id, action, label, body = {}) => {
    try {
      await api.post(`/sales-orders/${id}/${action}`, body);
      dispatch(addToast({ type: 'success', message: `Sales Order ${label}` }));
      invalidate();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const openFulfillModal = (so) => {
    const firstItem = so.items?.[0];
    const remaining = (firstItem?.quantity || 0) - (firstItem?.shippedQty || 0);
    setFulfillQty(remaining);
    setFulfillSo(so);
  };

  const handleFulfillSubmit = async (e) => {
    e.preventDefault();
    if (!fulfillSo) return;
    const item = fulfillSo.items[0];
    await triggerAction(fulfillSo._id, 'fulfill', 'fulfilled', {
      items: [
        {
          productId: item.productId?._id || item.productId,
          quantity: Number(fulfillQty),
        },
      ],
    });
    setFulfillSo(null);
  };

  const columns = [
    { key: 'orderNumber', label: 'SO #', render: (r) => <span className="font-mono text-xs font-semibold">{r.orderNumber}</span> },
    { key: 'customer', label: 'Customer', render: (r) => r.customerId?.name },
    { key: 'warehouse', label: 'Warehouse', render: (r) => r.warehouseId?.code },
    { key: 'totalAmount', label: 'Total', render: (r) => `$${r.totalAmount?.toLocaleString()}` },
    { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
    {
      key: 'actions',
      label: 'Workflow',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <button onClick={() => setDetailSo(r)} className="p-1.5 text-slate-500 hover:text-teal-600" title="View details">
            <Eye className="w-4 h-4" />
          </button>
          {r.status === 'DRAFT' && (
            <button onClick={() => triggerAction(r._id, 'confirm', 'confirmed & reserved')} className="px-2.5 py-1 text-xs bg-teal-50 text-teal-700 rounded-md font-medium">
              Confirm
            </button>
          )}
          {['CONFIRMED', 'RESERVED', 'PARTIALLY_FULFILLED'].includes(r.status) && (
            <button onClick={() => openFulfillModal(r)} className="px-2.5 py-1 text-xs bg-navy-900 text-white rounded-md font-medium">
              Fulfill
            </button>
          )}
          {['DRAFT', 'CONFIRMED', 'RESERVED', 'PARTIALLY_FULFILLED'].includes(r.status) && (
            <button onClick={() => triggerAction(r._id, 'cancel', 'cancelled')} className="px-2 py-1 text-xs text-rose-600 hover:underline">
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
        title="Sales Orders"
        subtitle="DRAFT → CONFIRMED (Reserved) → PARTIALLY_FULFILLED / FULFILLED"
        actions={
          <Button variant="primary" onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" />
            New Sales Order
          </Button>
        }
      />

      <div className="w-48">
        <Select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
          <option value="">All Statuses</option>
          <option value="DRAFT">DRAFT</option>
          <option value="CONFIRMED">CONFIRMED</option>
          <option value="PARTIALLY_FULFILLED">PARTIALLY_FULFILLED</option>
          <option value="FULFILLED">FULFILLED</option>
          <option value="CANCELLED">CANCELLED</option>
        </Select>
      </div>

      <DataTable
        columns={columns}
        data={sosQuery.data?.data || []}
        loading={sosQuery.isLoading}
        meta={sosQuery.data?.meta}
        onPageChange={setPage}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Sales Order">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Customer" required>
              <Select required value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })}>
                <option value="">Select customer...</option>
                {(customersQuery.data || []).map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </Select>
            </FormField>
            <FormField label="Fulfillment Warehouse" required>
              <Select required value={form.warehouseId} onChange={(e) => setForm({ ...form, warehouseId: e.target.value })}>
                <option value="">Select warehouse...</option>
                {(warehousesQuery.data || []).map((w) => <option key={w._id} value={w._id}>{w.name} ({w.code})</option>)}
              </Select>
            </FormField>
          </div>
          <FormField label="Product" required>
            <Select required value={form.productId} onChange={(e) => setForm({ ...form, productId: e.target.value })}>
              <option value="">Select product...</option>
              {(productsQuery.data || []).map((p) => <option key={p._id} value={p._id}>{p.name} ({p.sku})</option>)}
            </Select>
          </FormField>
          <div className="grid grid-cols-3 gap-3">
            <FormField label="Quantity" required><Input type="number" min={1} required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></FormField>
            <FormField label="Unit Price ($)" required><Input type="number" step="0.01" min={0} required value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} /></FormField>
            <FormField label="Allocation">
              <Select value={form.allocationStrategy} onChange={(e) => setForm({ ...form, allocationStrategy: e.target.value })}>
                <option value="FIFO">FIFO</option>
                <option value="FEFO">FEFO</option>
              </Select>
            </FormField>
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent">Create SO</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(fulfillSo)} onClose={() => setFulfillSo(null)} title={`Fulfill ${fulfillSo?.orderNumber}`}>
        <form onSubmit={handleFulfillSubmit} className="space-y-4">
          <p className="text-xs text-slate-500">
            Product: <strong>{fulfillSo?.items?.[0]?.productId?.name}</strong> · Ordered:{' '}
            {fulfillSo?.items?.[0]?.quantity} · Shipped: {fulfillSo?.items?.[0]?.shippedQty || 0}
          </p>
          <FormField label="Quantity to Fulfill" required>
            <Input
              type="number"
              min={1}
              max={(fulfillSo?.items?.[0]?.quantity || 0) - (fulfillSo?.items?.[0]?.shippedQty || 0)}
              required
              value={fulfillQty}
              onChange={(e) => setFulfillQty(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setFulfillSo(null)}>Cancel</Button>
            <Button type="submit" variant="primary">Confirm Fulfillment</Button>
          </div>
        </form>
      </Modal>

      <Drawer open={Boolean(detailSo)} onClose={() => setDetailSo(null)} title={detailSo?.orderNumber} subtitle={`Status: ${detailSo?.status}`}>
        {detailSo && (
          <div className="space-y-4 text-sm">
            <div>
              <p className="text-xs text-slate-500">Customer</p>
              <p className="font-semibold">{detailSo.customerId?.name}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Warehouse</p>
              <p className="font-semibold">{detailSo.warehouseId?.name} ({detailSo.warehouseId?.code})</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-2">Line Items</p>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border rounded-lg p-3">
                {detailSo.items?.map((item, idx) => (
                  <div key={idx} className="py-2 flex justify-between">
                    <div>
                      <p className="font-medium">{item.productId?.name}</p>
                      <p className="text-xs text-slate-500">
                        Reserved: {item.reservedQty || 0} · Shipped: {item.shippedQty || 0} / {item.quantity}
                      </p>
                    </div>
                    <span className="font-mono text-xs">${(item.quantity * item.unitPrice).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="pt-2 border-t flex justify-between font-bold">
              <span>Total</span>
              <span>${detailSo.totalAmount?.toLocaleString()}</span>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
