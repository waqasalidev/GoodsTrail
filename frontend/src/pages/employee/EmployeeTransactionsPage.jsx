import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, getErrorMessage } from '../../services/api';

export function EmployeeTransactionsPage() {
  const [type, setType] = useState('');
  const { data: movements = [], isLoading, isError, error } = useQuery({
    queryKey: ['employee', 'movements', type],
    queryFn: async () => {
      const params = { limit: 50 };
      if (type) params.type = type;
      const res = await api.get('/inventory/movements', { params });
      return res.data.data || [];
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Transaction History</h1>
          <p className="text-sm text-slate-500">Immutable record of stock receipts, issues, and movements.</p>
        </div>
        <select value={type} onChange={(e) => setType(e.target.value)} className="sm:w-52 px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm">
          <option value="">All Movement Types</option>
          <option value="RECEIPT">Receipt</option>
          <option value="DISPATCH">Dispatch / Issue</option>
          <option value="INITIAL_STOCK">Initial Stock</option>
          <option value="TRANSFER_IN">Transfer In</option>
          <option value="TRANSFER_OUT">Transfer Out</option>
        </select>
      </div>

      {isError && <div className="p-4 bg-rose-50 text-rose-700 rounded-xl text-sm">{getErrorMessage(error)}</div>}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {isLoading ? (
          <div className="h-48 animate-pulse bg-slate-100" />
        ) : movements.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-400">No stock transactions found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5">Product</th>
                  <th className="px-4 py-2.5">Warehouse</th>
                  <th className="px-4 py-2.5">Qty</th>
                  <th className="px-4 py-2.5">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {movements.map((m) => (
                  <tr key={m._id}>
                    <td className="px-4 py-2.5 whitespace-nowrap text-xs text-slate-500">{new Date(m.createdAt).toLocaleString()}</td>
                    <td className="px-4 py-2.5 font-mono text-xs">{m.type}</td>
                    <td className="px-4 py-2.5 font-medium">{m.productId?.name || '—'}</td>
                    <td className="px-4 py-2.5">{m.warehouseId?.code || '—'}</td>
                    <td className="px-4 py-2.5 font-mono font-semibold">{m.quantity > 0 ? `+${m.quantity}` : m.quantity}</td>
                    <td className="px-4 py-2.5 text-slate-600">{m.reason || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
