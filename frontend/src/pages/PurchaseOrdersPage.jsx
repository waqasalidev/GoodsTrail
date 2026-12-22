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
  DatePicker,
  Select,
  FormField,
} from '../components/ui';
import { PageHeader } from '../layouts/components/PageHeader';

export function PurchaseOrdersPage() {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [detailPo, setDetailPo] = useState(null);
  const [receivePo, setReceivePo] = useState(null);
  const [receiveQty, setReceiveQty] = useState(0);

  const [form, setForm] = useState({
    supplierId: '',
    warehouseId: '',
    productId: '',
    quantity: 50,
    unitPrice: 10,
    batchNumber: '',
    expiryDate: '',
  });

  const posQuery = useQuery({
    queryKey: ['purchase-orders', { page, statusFilter }],
    queryFn: () =>
      api
        .get('/purchase-orders', {
          params: { page, limit: 20, ...(statusFilter ? { status: statusFilter } : {}) },
        })
        .then((r) => r.data),
  });

  const suppliersQuery = useQuery({
    queryKey: ['suppliers-select'],
    queryFn: () => api.get('/suppliers?limit=100').then((r) => r.data.data || []),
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
    queryClient.invalidateQueries({ queryKey: ['purchase-orders'] });
    queryClient.invalidateQueries({ queryKey: ['inventory'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/purchase-orders', {
        supplierId: form.supplierId,
        warehouseId: form.warehouseId,
        items: [
          {
            productId: form.productId,
            quantity: Number(form.quantity),
            unitPrice: Number(form.unitPrice),
            batchNumber: form.batchNumber || undefined,
            expiryDate: form.expiryDate || undefined,
          },
        ],
      });
      dispatch(addToast({ type: 'success', message: 'Purchase order created' }));
      setModalOpen(false);
      invalidate();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const triggerAction = async (id, action, label, body = {}) => {
    try {
      await api.post(`/purchase-orders/${id}/${action}`, body);
      dispatch(addToast({ type: 'success', message: `PO ${label}` }));
      invalidate();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const openReceiveModal = (po) => {
    const firstItem = po.items?.[0];
    const remaining = (firstItem?.quantity || 0) - (firstItem?.receivedQty || 0);
    setReceiveQty(remaining);
    setReceivePo(po);
  };

  const handleReceiveSubmit = async (e) => {
    e.preventDefault();
    if (!receivePo) return;
    const item = receivePo.items[0];
    await triggerAction(receivePo._id, 'receive', 'received into stock', {
      items: [
        {
          productId: item.productId?._id || item.productId,
          quantity: Number(receiveQty),
        },
      ],
    });
    setReceivePo(null);
  };

  const columns = [
    { key: 'orderNumber', label: 'PO #', render: (r) => <span className="font-mono text-xs font-semibold">{r.orderNumber}</span> },
    { key: 'supplier', label: 'Supplier', render: (r) => r.supplierId?.name },
    { key: 'warehouse', label: 'Warehouse', render: (r) => r.warehouseId?.code },
    { key: 'totalAmount', label: 'Total', render: (r) => `$${r.totalAmount?.toLocaleString()}` },
    { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
    {
      key: 'actions',
      label: 'Workflow',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          <button onClick={() => setDetailPo(r)} className="p-1.5 text-slate-500 hover:text-teal-600" title="View details">
            <Eye className="w-4 h-4" />
          </button>
          {r.status === 'DRAFT' && (
            <button onClick={() => triggerAction(r._id, 'submit', 'submitted')} className="px-2.5 py-1 text-xs bg-amber-50 text-amber-800 rounded-md font-medium">
              Submit
            </button>
          )}
          {['DRAFT', 'SUBMITTED'].includes(r.status) && (
            <button onClick={() => triggerAction(r._id, 'approve', 'approved')} className="px-2.5 py-1 text-xs bg-teal-50 text-teal-700 rounded-md font-medium">
              Approve
            </button>
          )}
          {['APPROVED', 'PARTIALLY_RECEIVED'].includes(r.status) && (
            <button onClick={() => openReceiveModal(r)} className="px-2.5 py-1 text-xs bg-navy-900 text-white rounded-md font-medium">
              Receive
            </button>
          )}
          {['DRAFT', 'SUBMITTED', 'APPROVED'].includes(r.status) && (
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
        title="Purchase Orders"
        subtitle="DRAFT → SUBMITTED → APPROVED → PARTIALLY_RECEIVED / RECEIVED → COMPLETED"
        actions={
          <Button variant="primary" onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" />
            New Purchase Order
          </Button>
        }
      />

      <div className="w-48">
        <Select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
          <option value="">All Statuses</option>
          <option value="DRAFT">DRAFT</option>
          <option value="SUBMITTED">SUBMITTED</option>
          <option value="APPROVED">APPROVED</option>
          <option value="PARTIALLY_RECEIVED">PARTIALLY_RECEIVED</option>
          <option value="RECEIVED">RECEIVED</option>
          <option value="CANCELLED">CANCELLED</option>
        </Select>
      </div>

      <DataTable
        columns={columns}
        data={posQuery.data?.data || []}
        loading={posQuery.isLoading}
        meta={posQuery.data?.meta}
        onPageChange={setPage}
      />

      {/* Create PO Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Purchase Order">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Supplier" required>
              <Select required value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })}>
                <option value="">Select supplier...</option>
                {(suppliersQuery.data || []).map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </Select>
            </FormField>
            <FormField label="Receiving Warehouse" required>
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
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Quantity" required><Input type="number" min={1} required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></FormField>
            <FormField label="Unit Cost ($)" required><Input type="number" step="0.01" min={0} required value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: e.target.value })} /></FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Batch # (auto)"><Input value={form.batchNumber} onChange={(e) => setForm({ ...form, batchNumber: e.target.value })} className="uppercase font-mono" /></FormField>
            <FormField label="Expiry Date">
              <DatePicker
                presets="expiry"
                placeholder="Select expiry..."
                value={form.expiryDate}
                onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
              />
            </FormField>
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent">Create PO</Button>
          </div>
        </form>
      </Modal>

      {/* Partial/Full Receive Modal */}
      <Modal open={Boolean(receivePo)} onClose={() => setReceivePo(null)} title={`Receive ${receivePo?.orderNumber}`}>
        <form onSubmit={handleReceiveSubmit} className="space-y-4">
          <p className="text-xs text-slate-500">
            Product: <strong>{receivePo?.items?.[0]?.productId?.name}</strong> · Ordered:{' '}
            {receivePo?.items?.[0]?.quantity} · Already Received: {receivePo?.items?.[0]?.receivedQty || 0}
          </p>
          <FormField label="Quantity to Receive" required>
            <Input
              type="number"
              min={1}
              max={(receivePo?.items?.[0]?.quantity || 0) - (receivePo?.items?.[0]?.receivedQty || 0)}
              required
              value={receiveQty}
              onChange={(e) => setReceiveQty(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setReceivePo(null)}>Cancel</Button>
            <Button type="submit" variant="accent">Confirm Receive</Button>
          </div>
        </form>
      </Modal>

      {/* Detail Drawer */}
      <Drawer open={Boolean(detailPo)} onClose={() => setDetailPo(null)} title={detailPo?.orderNumber} subtitle={`Status: ${detailPo?.status}`}>
        {detailPo && (
          <div className="space-y-4 text-sm">
            <div>
              <p className="text-xs text-slate-500">Supplier</p>
              <p className="font-semibold">{detailPo.supplierId?.name}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Warehouse</p>
              <p className="font-semibold">{detailPo.warehouseId?.name} ({detailPo.warehouseId?.code})</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-2">Line Items</p>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border rounded-lg p-3">
                {detailPo.items?.map((item, idx) => (
                  <div key={idx} className="py-2 flex justify-between">
                    <div>
                      <p className="font-medium">{item.productId?.name}</p>
                      <p className="text-xs text-slate-500">Received: {item.receivedQty || 0} / {item.quantity}</p>
                    </div>
                    <span className="font-mono text-xs">${(item.quantity * item.unitPrice).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="pt-2 border-t flex justify-between font-bold">
              <span>Total</span>
              <span>${detailPo.totalAmount?.toLocaleString()}</span>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
