import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { api, getErrorMessage } from '../services/api';
import { addToast } from '../store/uiSlice';

export function SettingsPage() {
  const dispatch = useDispatch();
  const [org, setOrg] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get('/organizations/current')
      .then((res) => setOrg(res.data.data))
      .catch((err) => dispatch(addToast({ type: 'error', message: getErrorMessage(err) })));
  }, [dispatch]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch('/organizations/current', {
        name: org.name,
        industry: org.industry,
        settings: org.settings,
      });
      dispatch(addToast({ type: 'success', message: 'Organization settings saved' }));
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    } finally {
      setSaving(false);
    }
  };

  if (!org) return <div className="h-48 bg-white rounded-xl border border-slate-200 animate-pulse" />;

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Organization Settings</h1>
        <p className="text-sm text-slate-500">Configure tenant-wide inventory rules and allocation policies.</p>
      </div>

      <form onSubmit={handleSave} className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Organization Name</label>
          <input
            value={org.name || ''}
            onChange={(e) => setOrg({ ...org, name: e.target.value })}
            className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Industry</label>
          <input
            value={org.industry || ''}
            onChange={(e) => setOrg({ ...org, industry: e.target.value })}
            className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Default Allocation Strategy
            </label>
            <select
              value={org.settings?.defaultAllocationStrategy || 'FEFO'}
              onChange={(e) =>
                setOrg({
                  ...org,
                  settings: { ...org.settings, defaultAllocationStrategy: e.target.value },
                })
              }
              className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm bg-white"
            >
              <option value="FEFO">FEFO (First Expired, First Out)</option>
              <option value="FIFO">FIFO (First In, First Out)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Expiry Alert Window (Days)
            </label>
            <input
              type="number"
              min={1}
              max={365}
              value={org.settings?.expiryAlertDays ?? 30}
              onChange={(e) =>
                setOrg({
                  ...org,
                  settings: { ...org.settings, expiryAlertDays: Number(e.target.value) },
                })
              }
              className="w-full px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
            />
          </div>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 bg-navy-900 text-white text-sm font-semibold rounded-lg hover:bg-navy-800 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
