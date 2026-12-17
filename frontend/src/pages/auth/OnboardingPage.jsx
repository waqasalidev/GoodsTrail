import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { CheckCircle2, ArrowRight } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';

export function OnboardingPage() {
  const navigate = useNavigate();
  const user = useSelector((s) => s.auth.user);
  const [warehouseName, setWarehouseName] = useState('Main Distribution Hub');
  const [warehouseCode, setWarehouseCode] = useState('WH-MAIN');
  const [strategy, setStrategy] = useState('FEFO');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleComplete = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await api.patch('/organizations/current', {
        settings: { defaultAllocationStrategy: strategy },
      });
      await api.post('/warehouses', {
        name: warehouseName,
        code: warehouseCode,
        type: 'MAIN',
      });
      navigate('/dashboard');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-lg p-8">
        <div className="flex items-center gap-2 text-teal-600 text-xs font-semibold uppercase tracking-wider mb-2">
          <CheckCircle2 className="w-4 h-4" />
          Workspace Ready
        </div>
        <h1 className="text-2xl font-bold text-slate-900">
          Welcome, {user?.name || 'Owner'}
        </h1>
        <p className="text-sm text-slate-500 mt-1 mb-6">
          Configure your first warehouse and default batch allocation rule for{' '}
          <span className="font-semibold text-slate-700">{user?.organization?.name}</span>.
        </p>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleComplete} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Primary Warehouse Name
            </label>
            <input
              required
              value={warehouseName}
              onChange={(e) => setWarehouseName(e.target.value)}
              className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Warehouse Code
            </label>
            <input
              required
              value={warehouseCode}
              onChange={(e) => setWarehouseCode(e.target.value)}
              className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm uppercase font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Default Batch Allocation Strategy
            </label>
            <select
              value={strategy}
              onChange={(e) => setStrategy(e.target.value)}
              className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm bg-white"
            >
              <option value="FEFO">FEFO (First Expired, First Out) — Recommended</option>
              <option value="FIFO">FIFO (First In, First Out)</option>
            </select>
          </div>

          <div className="flex items-center justify-between pt-4">
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="text-sm text-slate-500 hover:text-slate-800"
            >
              Skip for now
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-navy-900 text-white text-sm font-semibold rounded-lg hover:bg-navy-800 disabled:opacity-50"
            >
              {loading ? 'Saving...' : 'Launch Dashboard'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
