import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { GitBranch, Truck, Warehouse, UserCheck, AlertTriangle, PackageCheck } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { Badge, Select } from '../components/ui';

export function TraceabilityPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [batches, setBatches] = useState([]);
  const [selectedId, setSelectedId] = useState(searchParams.get('batchId') || '');
  const [trace, setTrace] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/batches?limit=100').then((res) => {
      setBatches(res.data.data);
      if (!selectedId && res.data.data.length > 0) {
        setSelectedId(res.data.data[0]._id);
      }
    });
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    setLoading(true);
    setError('');
    setSearchParams({ batchId: selectedId });
    api
      .get(`/batches/${selectedId}/traceability`)
      .then((res) => setTrace(res.data.data))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [selectedId, setSearchParams]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-[#10213F] dark:text-slate-100 flex items-center gap-2 tracking-tight">
            <GitBranch className="w-6 h-6 text-[#079FAD] shrink-0" />
            <span>End-to-End Batch Traceability</span>
          </h1>
          <p className="text-sm text-[#64748B] dark:text-slate-400 mt-0.5">
            Full chain-of-custody from origin supplier to warehouse movements and customer dispatch.
          </p>
        </div>

        <div className="w-full sm:w-80">
          <Select
            aria-label="Select batch to trace"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="font-mono"
          >
            <option value="">Select a batch to trace...</option>
            {batches.map((b) => (
              <option key={b._id} value={b._id}>
                {b.batchNumber} — {b.productId?.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 rounded-xl text-sm">
          {error}
        </div>
      )}
      {loading && (
        <div className="h-64 bg-white dark:bg-slate-900 rounded-xl border border-[#E5EDF5] dark:border-slate-800 animate-pulse" />
      )}

      {!loading && trace && (
        <div className="space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-[#E5EDF5] dark:border-slate-800">
              <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-slate-400">
                <Truck className="w-4 h-4 text-[#079FAD]" /> Origin Supplier
              </div>
              <p className="font-semibold text-[#10213F] dark:text-slate-100 mt-1">
                {trace.supplier?.name || 'Direct / Internal'}
              </p>
              {trace.purchaseOrder && (
                <p className="text-xs font-mono text-[#64748B] dark:text-slate-400 mt-0.5">
                  {trace.purchaseOrder.orderNumber}
                </p>
              )}
            </div>

            <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-[#E5EDF5] dark:border-slate-800">
              <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-slate-400">
                <Warehouse className="w-4 h-4 text-[#079FAD]" /> Current Warehouse
              </div>
              <p className="font-semibold text-[#10213F] dark:text-slate-100 mt-1">{trace.warehouse?.name}</p>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5 tabular-nums">
                {trace.batch.availableQuantity} / {trace.batch.initialQuantity} units remaining
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-[#E5EDF5] dark:border-slate-800">
              <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-slate-400">
                <UserCheck className="w-4 h-4 text-indigo-500" /> Customer Dispatches
              </div>
              <p className="font-semibold text-[#10213F] dark:text-slate-100 mt-1 tabular-nums">
                {trace.customerDispatches.length} orders
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5 tabular-nums">
                {trace.customerDispatches.reduce((s, d) => s + d.quantity, 0)} units shipped
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-[#E5EDF5] dark:border-slate-800">
              <div className="flex items-center gap-2 text-xs text-[#64748B] dark:text-slate-400">
                <AlertTriangle className="w-4 h-4 text-[#DC5252]" /> Batch Status
              </div>
              <div className="mt-1.5">
                <Badge status={trace.batch.status} />
              </div>
            </div>
          </div>

          {/* Visual Timeline */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#E5EDF5] dark:border-slate-800 p-5 sm:p-6">
            <h2 className="text-sm font-semibold text-[#10213F] dark:text-slate-100 mb-5">
              Chain-of-Custody Timeline
            </h2>
            <div className="relative pl-6 border-l-2 border-[#E5EDF5] dark:border-slate-700 space-y-6">
              {trace.timeline.map((ev, idx) => (
                <div key={idx} className="relative">
                  <span
                    className={`absolute -left-[31px] top-1 w-4 h-4 rounded-full border-2 border-white dark:border-slate-900 ${
                      ev.stage === 'RECALL'
                        ? 'bg-rose-500'
                        : ev.stage === 'ORIGIN'
                        ? 'bg-teal-500'
                        : 'bg-navy-900 dark:bg-sky-400'
                    }`}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <PackageCheck className="w-4 h-4 text-slate-400" />
                      <span className="font-semibold text-sm text-[#10213F] dark:text-slate-100">{ev.title}</span>
                      <Badge status={ev.stage} />
                    </div>
                    <span className="text-xs text-[#64748B] dark:text-slate-400">
                      {new Date(ev.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/60 rounded-lg p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    {Object.entries(ev.details || {})
                      .filter(([, v]) => v !== null && v !== undefined && v !== '')
                      .map(([k, v]) => (
                        <div key={k} className="min-w-0 truncate">
                          <span className="text-slate-400 dark:text-slate-500 capitalize">{k}: </span>
                          <span className="font-medium text-slate-700 dark:text-slate-200">{String(v)}</span>
                        </div>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Affected Customers */}
          {trace.customerDispatches.length > 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#E5EDF5] dark:border-slate-800 p-5 overflow-x-auto">
              <h2 className="text-sm font-semibold text-[#10213F] dark:text-slate-100 mb-3">
                Downstream Customer Destinations
              </h2>
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-[#E5EDF5] dark:border-slate-800 text-xs text-[#64748B] dark:text-slate-400 uppercase">
                    <th className="py-2 pr-3">Sales Order</th>
                    <th className="py-2 pr-3">Customer</th>
                    <th className="py-2 pr-3">Quantity</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EDF5] dark:divide-slate-800">
                  {trace.customerDispatches.map((d, i) => (
                    <tr key={i}>
                      <td className="py-2.5 pr-3 font-mono text-xs text-[#10213F] dark:text-slate-200">{d.orderNumber}</td>
                      <td className="py-2.5 pr-3 text-[#10213F] dark:text-slate-200">{d.customerName}</td>
                      <td className="py-2.5 pr-3 font-semibold text-[#10213F] dark:text-slate-100">{d.quantity}</td>
                      <td className="py-2.5">
                        <Badge status={d.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
