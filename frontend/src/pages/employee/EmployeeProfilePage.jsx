import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { api, getErrorMessage } from '../../services/api';
import { addToast } from '../../store/uiSlice';

export function EmployeeProfilePage() {
  const dispatch = useDispatch();
  const user = useSelector((s) => s.auth.user);
  const [prefs, setPrefs] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get('/settings/preferences')
      .then((res) => setPrefs(res.data.data))
      .catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.patch('/settings/preferences', prefs);
      setPrefs(data.data);
      dispatch(addToast({ type: 'success', message: 'Personal preferences saved' }));
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Profile &amp; Preferences</h1>
        <p className="text-sm text-slate-500">Account details and personal display preferences.</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2 text-sm">
        <p><span className="text-slate-500">Name:</span> <span className="font-semibold">{user?.name}</span></p>
        <p><span className="text-slate-500">Email:</span> <span className="font-semibold">{user?.email}</span></p>
        <p><span className="text-slate-500">Role:</span> <span className="font-mono text-xs px-2 py-0.5 bg-slate-100 rounded">{user?.role}</span></p>
        <p><span className="text-slate-500">Organization:</span> <span className="font-semibold">{user?.organization?.name}</span></p>
      </div>

      {prefs && (
        <form onSubmit={handleSave} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Timezone</label>
              <input value={prefs.timezone || 'UTC'} onChange={(e) => setPrefs({ ...prefs, timezone: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date Format</label>
              <select value={prefs.dateFormat || 'YYYY-MM-DD'} onChange={(e) => setPrefs({ ...prefs, dateFormat: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white">
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                <option value="DD/MM/YYYY">DD/MM/YYYY</option>
              </select>
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={prefs.inAppNotifications !== false} onChange={(e) => setPrefs({ ...prefs, inAppNotifications: e.target.checked })} />
            Enable in-app notifications
          </label>
          <button type="submit" disabled={saving} className="px-4 py-2 bg-navy-900 text-white text-sm font-medium rounded-lg hover:bg-navy-800 disabled:opacity-50">
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </form>
      )}
    </div>
  );
}
