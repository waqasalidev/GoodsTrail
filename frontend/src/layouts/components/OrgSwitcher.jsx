import { useEffect, useState } from 'react';
import { Building2, Check, Plus, ChevronDown } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { api, getErrorMessage } from '../../services/api';
import { setCredentials } from '../../store/authSlice';
import { addToast } from '../../store/uiSlice';
import { Dropdown, Modal, Button, Input, FormField } from '../../components/ui';

export function OrgSwitcher() {
  const dispatch = useDispatch();
  const { user, accessToken } = useSelector((s) => s.auth);
  const [orgs, setOrgs] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [industry, setIndustry] = useState('');
  const [creating, setCreating] = useState(false);

  const loadOrgs = () => {
    if (!accessToken) return;
    api
      .get('/organizations')
      .then((res) => setOrgs(res.data.data || []))
      .catch(() => {});
  };

  useEffect(() => {
    loadOrgs();
  }, [accessToken, user?.organizationId]);

  const handleSwitch = async (orgId) => {
    if (orgId === user?.organizationId) return;
    try {
      const { data } = await api.post(`/organizations/${orgId}/switch`);
      dispatch(setCredentials(data.data));
      dispatch(addToast({ type: 'success', message: `Switched to ${data.data.organization.name}` }));
      window.location.reload();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const { data } = await api.post('/organizations', { name, industry });
      setCreateOpen(false);
      setName('');
      setIndustry('');
      await handleSwitch(data.data._id);
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    } finally {
      setCreating(false);
    }
  };

  return (
    <>
      <Dropdown
        align="left"
        trigger={
          <button
            type="button"
            className="inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 max-w-full"
          >
            <Building2 className="w-3.5 h-3.5 text-teal-600 shrink-0" />
            <span className="max-w-[92px] sm:max-w-[150px] truncate">{user?.organization?.name || 'Organization'}</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          </button>
        }
      >
        <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          Organizations
        </div>
        {orgs.map((o) => (
          <button
            key={o._id}
            type="button"
            onClick={() => handleSwitch(o._id)}
            className="w-full px-3 py-2 text-left text-xs flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <span className="truncate font-medium text-slate-800 dark:text-slate-200">
              {o.name}
            </span>
            {o._id === user?.organizationId && <Check className="w-3.5 h-3.5 text-teal-600" />}
          </button>
        ))}
        <div className="border-t border-slate-100 dark:border-slate-800 mt-1 pt-1">
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="w-full px-3 py-2 text-left text-xs font-semibold text-teal-600 flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Organization
          </button>
        </div>
      </Dropdown>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Organization">
        <form onSubmit={handleCreate} className="space-y-4">
          <FormField label="Organization Name" required>
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Acme Global Logistics"
            />
          </FormField>
          <FormField label="Industry">
            <Input
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder="Pharmaceuticals, Retail, Manufacturing..."
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" loading={creating}>
              Create &amp; Switch
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
