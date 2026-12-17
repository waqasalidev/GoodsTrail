import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { GitBranch, Truck, Warehouse, UserCheck, AlertTriangle, PackageCheck } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { Badge } from '../components/ui/Badge';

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
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <GitBranch className="w-6 h-6 text-teal-600" />
            End-to-End Batch Traceability
          </h1>
          <p className="text-sm text-slate-500">
            Full chain-of-custody from origin supplier to warehouse movements and customer dispatch.
          </p>
        </div>

        <select
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-sm font-mono min-w-64"
        >
          <option value="">Select a batch to trace...</option>
          {batches.map((b) => (
            <option key={b._id} value={b._id}>
              {b.batchNumber} — {b.productId?.name}
            </option>
          ))}
        </select>
      </div>

      {error && <div className="p-4 bg-rose-50 text-rose-700 rounded-xl text-sm">{error}</div>}
      {loading && <div className="h-64 bg-white rounded-xl border border-slate-200 animate-pulse" />}

      {!loading && trace && (
        <div className="space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Truck className="w-4 h-4 text-teal-600" /> Origin Supplier
              </div>
              <p className="font-semibold mt-1">{trace.supplier?.name || 'Direct / Internal'}</p>
              {trace.purchaseOrder && (
                <p className="text-xs font-mono text-slate-400 mt-0.5">{trace.purchaseOrder.orderNumber}</p>
              )}
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Warehouse className="w-4 h-4 text-navy-900" /> Current Warehouse
              </div>
              <p className="font-semibold mt-1">{trace.warehouse?.name}</p>
              <p className="text-xs text-slate-400 mt-0.5">
                {trace.batch.availableQuantity} / {trace.batch.initialQuantity} units remaining
              </p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <UserCheck className="w-4 h-4 text-indigo-600" /> Customer Dispatches
              </div>
              <p className="font-semibold mt-1">{trace.customerDispatches.length} orders</p>
              <p className="text-xs text-slate-400 mt-0.5">
                {trace.customerDispatches.reduce((s, d) => s + d.quantity, 0)} units shipped
              </p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <AlertTriangle className="w-4 h-4 text-rose-500" /> Batch Status
              </div>
              <div className="mt-1.5">
                <Badge status={trace.batch.status} />
              </div>
            </div>
          </div>

          {/* Visual Timeline */}
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="text-sm font-semibold text-slate-800 mb-5">Chain-of-Custody Timeline</h2>
            <div className="relative pl-6 border-l-2 border-slate-200 space-y-6">
              {trace.timeline.map((ev, idx) => (
                <div key={idx} className="relative">
                  <span
                    className={`absolute -left-[31px] top-1 w-4 h-4 rounded-full border-2 border-white ${
                      ev.stage === 'RECALL'
                        ? 'bg-rose-500'
                        : ev.stage === 'ORIGIN'
                        ? 'bg-teal-500'
                        : 'bg-navy-900'
                    }`}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <PackageCheck className="w-4 h-4 text-slate-400" />
                      <span className="font-semibold text-sm text-slate-900">{ev.title}</span>
                      <Badge status={ev.stage} />
                    </div>
                    <span className="text-xs text-slate-400">
                      {new Date(ev.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs text-slate-600 bg-slate-50 rounded-lg p-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {Object.entries(ev.details || {})
                      .filter(([, v]) => v !== null && v !== undefined && v !== '')
                      .map(([k, v]) => (
                        <div key={k}>
                          <span className="text-slate-400 capitalize">{k}: </span>
                          <span className="font-medium text-slate-700">{String(v)}</span>
                        </div>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Affected Customers */}
          {trace.customerDispatches.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h2 className="text-sm font-semibold text-slate-800 mb-3">Downstream Customer Destinations</h2>
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                    <th className="py-2">Sales Order</th>
                    <th className="py-2">Customer</th>
                    <th className="py-2">Quantity</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {trace.customerDispatches.map((cd, i) => (
                    <tr key={i}>
                      <td className="py-2.5 font-mono text-xs font-semibold">{cd.orderNumber}</td>
                      <td className="py-2.5">{cd.customer?.name || 'Customer'}</td>
                      <td className="py-2.5 font-semibold">{cd.quantity}</td>
                      <td className="py-2.5">
                        <Badge status={cd.status} />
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
