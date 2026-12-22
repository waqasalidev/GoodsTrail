import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useQueryClient } from '@tanstack/react-query';
import { Building2, Sliders, Plug, Paperclip, Store, CheckCircle2, AlertTriangle, Send, ExternalLink } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { addToast } from '../store/uiSlice';
import { getCurrencyForCountry, COUNTRY_OPTIONS, CURRENCY_OPTIONS } from '../utils/formatters';
import { Select } from '../components/ui';
import { FileAttachmentsPanel } from '../components/FileAttachmentsPanel';

const TABS = [
  { id: 'organization', label: 'Organization', icon: Building2 },
  { id: 'storefront', label: 'Storefront', icon: Store },
  { id: 'preferences', label: 'My Preferences', icon: Sliders },
  { id: 'integrations', label: 'Integrations', icon: Plug },
  { id: 'files', label: 'File Attachments', icon: Paperclip },
];

export function SettingsPage() {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const user = useSelector((s) => s.auth.user);
  const canEditOrg = ['OWNER', 'ADMIN', 'SUPER_ADMIN'].includes(user?.role);

  const [activeTab, setActiveTab] = useState('organization');
  const [org, setOrg] = useState(null);
  const [prefs, setPrefs] = useState(null);
  const [integrations, setIntegrations] = useState(null);
  const [savingOrg, setSavingOrg] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [testEmailTo, setTestEmailTo] = useState(user?.email || '');
  const [sendingTest, setSendingTest] = useState(false);
  const [testResult, setTestResult] = useState(null);

  useEffect(() => {
    api
      .get('/settings/organization')
      .then((res) => setOrg(res.data.data))
      .catch((err) => dispatch(addToast({ type: 'error', message: getErrorMessage(err) })));

    api
      .get('/settings/preferences')
      .then((res) => setPrefs(res.data.data))
      .catch((err) => dispatch(addToast({ type: 'error', message: getErrorMessage(err) })));

    api
      .get('/settings/integrations')
      .then((res) => setIntegrations(res.data.data))
      .catch((err) => dispatch(addToast({ type: 'error', message: getErrorMessage(err) })));
  }, [dispatch]);

  const handleSaveOrg = async (e) => {
    e.preventDefault();
    setSavingOrg(true);
    try {
      const { data } = await api.patch('/settings/organization', {
        name: org.name,
        industry: org.industry,
        email: org.email || '',
        phone: org.phone || '',
        address: org.address || {},
        settings: org.settings || {},
      });
      setOrg(data.data);
      queryClient.invalidateQueries({ queryKey: ['org-current'] });
      dispatch(addToast({ type: 'success', message: 'Organization settings saved' }));
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    } finally {
      setSavingOrg(false);
    }
  };

  const handleSavePrefs = async (e) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      const { data } = await api.patch('/settings/preferences', prefs);
      setPrefs(data.data);
      dispatch(addToast({ type: 'success', message: 'Personal preferences saved' }));
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleSendTestEmail = async (e) => {
    e.preventDefault();
    setSendingTest(true);
    setTestResult(null);
    try {
      const { data } = await api.post('/settings/integrations/test-email', { to: testEmailTo });
      setTestResult(data.data);
      dispatch(
        addToast({
          type: data.data?.delivered ? 'success' : 'warning',
          message: data.message,
        })
      );
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    } finally {
      setSendingTest(false);
    }
  };

  const handleSaveStorefront = async (e) => {
    e.preventDefault();
    setSavingOrg(true);
    try {
      const { data } = await api.patch('/settings/organization', {
        storefront: org.storefront || {},
      });
      setOrg(data.data);
      dispatch(addToast({ type: 'success', message: 'Storefront settings saved' }));
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    } finally {
      setSavingOrg(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#10213F] dark:text-slate-100 tracking-tight">System Settings</h1>
        <p className="text-sm text-[#64748B] dark:text-slate-400">
          Manage organization configuration, personal preferences, external integrations, and attachments.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-[#E5EDF5] dark:border-slate-800 pb-3">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const handleSaveStorefront = async (e) => {
    e.preventDefault();
    setSavingOrg(true);
    try {
      const { data } = await api.patch('/settings/organization', {
        storefront: org.storefront || {},
      });
      setOrg(data.data);
      dispatch(addToast({ type: 'success', message: 'Storefront settings saved' }));
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    } finally {
      setSavingOrg(false);
    }
  };

  return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? 'bg-navy-900 text-white dark:bg-[#079FAD]'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-[#E5EDF5] dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 1. Organization Settings */}
      {activeTab === 'organization' && (
        !org ? (
          <div className="h-56 bg-white dark:bg-slate-900 rounded-xl border border-[#E5EDF5] dark:border-slate-800 animate-pulse" />
        ) : (
          <form onSubmit={handleSaveOrg} className="bg-white dark:bg-slate-900 rounded-xl border border-[#E5EDF5] dark:border-slate-800 p-6 space-y-5">
            {!canEditOrg && (
              <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg text-xs">
                Read-only view: Only organization Owners and Admins can modify organization settings.
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Organization Name</label>
                <input
                  disabled={!canEditOrg}
                  value={org.name || ''}
                  onChange={(e) => setOrg({ ...org, name: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-slate-800/70 dark:disabled:text-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Industry</label>
                <input
                  disabled={!canEditOrg}
                  value={org.industry || ''}
                  onChange={(e) => setOrg({ ...org, industry: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-slate-800/70 dark:disabled:text-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Contact Email</label>
                <input
                  type="email"
                  disabled={!canEditOrg}
                  value={org.email || ''}
                  onChange={(e) => setOrg({ ...org, email: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-slate-800/70 dark:disabled:text-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Contact Phone</label>
                <input
                  disabled={!canEditOrg}
                  value={org.phone || ''}
                  onChange={(e) => setOrg({ ...org, phone: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-slate-800/70 dark:disabled:text-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Country</label>
                <Select
                  disabled={!canEditOrg}
                  value={org.address?.country || ''}
                  onChange={(e) => {
                    const nextCountry = e.target.value;
                    const mappedCurrency = getCurrencyForCountry(nextCountry);
                    setOrg({
                      ...org,
                      address: { ...(org.address || {}), country: nextCountry },
                      ...(mappedCurrency
                        ? { settings: { ...(org.settings || {}), currency: mappedCurrency } }
                        : {}),
                    });
                  }}
                >
                  <option value="">Select country...</option>
                  {org.address?.country &&
                    !COUNTRY_OPTIONS.some((c) => c.toLowerCase() === org.address.country.toLowerCase()) && (
                      <option value={org.address.country}>{org.address.country}</option>
                    )}
                  {COUNTRY_OPTIONS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Default Currency</label>
                <Select
                  disabled={!canEditOrg}
                  value={(org.settings?.currency || 'USD').toUpperCase()}
                  onChange={(e) =>
                    setOrg({ ...org, settings: { ...(org.settings || {}), currency: e.target.value } })
                  }
                >
                  {CURRENCY_OPTIONS.map((code) => (
                    <option key={code} value={code}>{code}</option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Timezone</label>
                <input
                  disabled={!canEditOrg}
                  value={org.settings?.timezone || 'UTC'}
                  onChange={(e) =>
                    setOrg({ ...org, settings: { ...(org.settings || {}), timezone: e.target.value } })
                  }
                  className="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-slate-800/70 dark:disabled:text-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Date Format</label>
                <select
                  disabled={!canEditOrg}
                  value={org.settings?.dateFormat || 'YYYY-MM-DD'}
                  onChange={(e) =>
                    setOrg({ ...org, settings: { ...(org.settings || {}), dateFormat: e.target.value } })
                  }
                  className="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-slate-800/70 dark:disabled:text-slate-300 dark:[color-scheme:dark]"
                >
                  <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                  <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                  <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Allocation Strategy</label>
                <select
                  disabled={!canEditOrg}
                  value={org.settings?.defaultAllocationStrategy || 'FEFO'}
                  onChange={(e) =>
                    setOrg({
                      ...org,
                      settings: { ...(org.settings || {}), defaultAllocationStrategy: e.target.value },
                    })
                  }
                  className="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-slate-800/70 dark:disabled:text-slate-300 dark:[color-scheme:dark]"
                >
                  <option value="FEFO">FEFO (First Expired, First Out)</option>
                  <option value="FIFO">FIFO (First In, First Out)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Expiry Alert Window (Days)</label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  disabled={!canEditOrg}
                  value={org.settings?.expiryAlertDays ?? 30}
                  onChange={(e) =>
                    setOrg({
                      ...org,
                      settings: { ...(org.settings || {}), expiryAlertDays: Number(e.target.value) },
                    })
                  }
                  className="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-slate-800/70 dark:disabled:text-slate-300"
                />
              </div>
            </div>

            {canEditOrg && (
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={savingOrg}
                  className="px-4 py-2 bg-navy-900 text-white text-sm font-medium rounded-lg hover:bg-navy-800 disabled:opacity-50"
                >
                  {savingOrg ? 'Saving...' : 'Save Organization Settings'}
                </button>
              </div>
            )}
          </form>
        )
      )}

      {/* 2. Personal Preferences */}
      {activeTab === 'preferences' && (
        !prefs ? (
          <div className="h-56 bg-white dark:bg-slate-900 rounded-xl border border-[#E5EDF5] dark:border-slate-800 animate-pulse" />
        ) : (
          <form onSubmit={handleSavePrefs} className="bg-white dark:bg-slate-900 rounded-xl border border-[#E5EDF5] dark:border-slate-800 p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Personal Timezone</label>
                <input
                  value={prefs.timezone || 'UTC'}
                  onChange={(e) => setPrefs({ ...prefs, timezone: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Date Format</label>
                <select
                  value={prefs.dateFormat || 'YYYY-MM-DD'}
                  onChange={(e) => setPrefs({ ...prefs, dateFormat: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                >
                  <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                  <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                  <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Dashboard Range</label>
                <select
                  value={prefs.dashboardDefaultRange || '30d'}
                  onChange={(e) => setPrefs({ ...prefs, dashboardDefaultRange: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                >
                  <option value="7d">Last 7 Days</option>
                  <option value="30d">Last 30 Days</option>
                  <option value="90d">Last 90 Days</option>
                  <option value="1y">Last 1 Year</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold text-slate-700 uppercase">Notification Preferences</p>
              <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={prefs.inAppNotifications !== false}
                  onChange={(e) => setPrefs({ ...prefs, inAppNotifications: e.target.checked })}
                />
                Enable real-time in-app notifications
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={prefs.emailNotifications?.lowStock !== false}
                  onChange={(e) =>
                    setPrefs({
                      ...prefs,
                      emailNotifications: { ...(prefs.emailNotifications || {}), lowStock: e.target.checked },
                    })
                  }
                />
                Email me on low-stock alerts
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={prefs.emailNotifications?.recalls !== false}
                  onChange={(e) =>
                    setPrefs({
                      ...prefs,
                      emailNotifications: { ...(prefs.emailNotifications || {}), recalls: e.target.checked },
                    })
                  }
                />
                Email me on batch recall activations
              </label>
            </div>

            <button
              type="submit"
              disabled={savingPrefs}
              className="px-4 py-2 bg-navy-900 text-white text-sm font-medium rounded-lg hover:bg-navy-800 disabled:opacity-50"
            >
              {savingPrefs ? 'Saving...' : 'Save Personal Preferences'}
            </button>
          </form>
        )
      )}

      {/* 3. Integrations */}
      {activeTab === 'integrations' && (
        !integrations ? (
          <div className="h-56 bg-white dark:bg-slate-900 rounded-xl border border-[#E5EDF5] dark:border-slate-800 animate-pulse" />
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Email Provider Card */}
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#E5EDF5] dark:border-slate-800 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Email Delivery Provider</h3>
                  {integrations.email?.configured ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Connected ({integrations.email.provider})
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700">
                      <AlertTriangle className="w-3.5 h-3.5" /> Fallback Mode
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  {integrations.email?.message || `Active provider: ${integrations.email?.provider}`}
                </p>
                {!integrations.email?.configured && (
                  <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg font-mono">
                    Set RESEND_API_KEY or SMTP_HOST / SMTP_USER / SMTP_PASS in backend environment.
                  </p>
                )}
              </div>

              {/* Storage Provider Card */}
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-[#E5EDF5] dark:border-slate-800 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">File Storage Provider</h3>
                  {integrations.storage?.configured ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Cloudinary
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                      Local Filesystem
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500">{integrations.storage?.message}</p>
                {!integrations.storage?.configured && (
                  <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg font-mono">
                    Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET for persistent cloud storage.
                  </p>
                )}
              </div>
            </div>

            {canEditOrg && (
              <form onSubmit={handleSendTestEmail} className="bg-white dark:bg-slate-900 rounded-xl border border-[#E5EDF5] dark:border-slate-800 p-5 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Send Test Email</h3>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="email"
                    required
                    value={testEmailTo}
                    onChange={(e) => setTestEmailTo(e.target.value)}
                    placeholder="recipient@example.com"
                    className="flex-1 px-3.5 py-2 border border-slate-200 rounded-lg text-sm"
                  />
                  <button
                    type="submit"
                    disabled={sendingTest}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-navy-900 text-white text-sm font-medium rounded-lg hover:bg-navy-800 disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                    {sendingTest ? 'Sending...' : 'Send Test'}
                  </button>
                </div>
                {testResult && (
                  <pre className="text-xs bg-slate-50 p-3 rounded-lg border border-slate-200 overflow-x-auto">
                    {JSON.stringify(testResult, null, 2)}
                  </pre>
                )}
              </form>
            )}
          </div>
        )
      )}

      {/* 4. File Attachments */}
      {activeTab === 'files' && <FileAttachmentsPanel />}

      {/* 5. Public Storefront Settings */}
      {activeTab === 'storefront' && (
        !org ? (
          <div className="h-56 bg-white dark:bg-slate-900 rounded-xl border border-[#E5EDF5] dark:border-slate-800 animate-pulse" />
        ) : (
          <form onSubmit={handleSaveStorefront} className="bg-white dark:bg-slate-900 rounded-xl border border-[#E5EDF5] dark:border-slate-800 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Public Customer Storefront</h2>
                <p className="text-xs text-slate-500">
                  Public URL: <code className="font-mono text-teal-700">/store/{org.slug}</code>
                </p>
              </div>
              {org.storefront?.enabled && (
                <a
                  href={`/store/${org.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-700 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open Storefront
                </a>
              )}
            </div>

            {!canEditOrg && (
              <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg text-xs">
                Read-only view: Only organization Owners and Admins can modify storefront settings.
              </div>
            )}

            <label className="flex items-center gap-2 text-sm font-medium text-slate-800 dark:text-slate-200">
              <input
                type="checkbox"
                disabled={!canEditOrg}
                checked={Boolean(org.storefront?.enabled)}
                onChange={(e) =>
                  setOrg({ ...org, storefront: { ...(org.storefront || {}), enabled: e.target.checked } })
                }
              />
              Enable public storefront catalog
            </label>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Storefront Headline</label>
              <input
                disabled={!canEditOrg}
                value={org.storefront?.headline || ''}
                onChange={(e) =>
                  setOrg({ ...org, storefront: { ...(org.storefront || {}), headline: e.target.value } })
                }
                className="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-slate-800/70 dark:disabled:text-slate-300"
                placeholder="Wholesale Medical & Cold-Chain Supplies"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Storefront Description</label>
              <textarea
                rows={3}
                disabled={!canEditOrg}
                value={org.storefront?.description || ''}
                onChange={(e) =>
                  setOrg({ ...org, storefront: { ...(org.storefront || {}), description: e.target.value } })
                }
                className="w-full px-3.5 py-2 border border-slate-200 dark:border-slate-700 rounded-lg text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-slate-800/70 dark:disabled:text-slate-300"
              />
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  disabled={!canEditOrg}
                  checked={Boolean(org.storefront?.showExactQuantity)}
                  onChange={(e) =>
                    setOrg({
                      ...org,
                      storefront: { ...(org.storefront || {}), showExactQuantity: e.target.checked },
                    })
                  }
                />
                Show exact available stock quantity to customers (otherwise shows In Stock / Low Stock / Out of Stock)
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  disabled={!canEditOrg}
                  checked={Boolean(org.storefront?.defaultProductVisibility)}
                  onChange={(e) =>
                    setOrg({
                      ...org,
                      storefront: {
                        ...(org.storefront || {}),
                        defaultProductVisibility: e.target.checked,
                      },
                    })
                  }
                />
                Default newly created products to published
              </label>
            </div>

            {canEditOrg && (
              <button
                type="submit"
                disabled={savingOrg}
                className="px-4 py-2 bg-navy-900 text-white text-sm font-medium rounded-lg hover:bg-navy-800 disabled:opacity-50"
              >
                {savingOrg ? 'Saving...' : 'Save Storefront Settings'}
              </button>
            )}
          </form>
        )
      )}
    </div>
  );
}
