import { useCallback, useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Plus, Mail, Trash2, ShieldAlert } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { addToast } from '../store/uiSlice';
import { DataTable, Modal, Badge, Button, Input, Select, FormField } from '../components/ui';
import { PageHeader } from '../layouts/components/PageHeader';

const ROLES = ['ADMIN', 'MANAGER', 'WAREHOUSE_MANAGER', 'EMPLOYEE', 'VIEWER'];

export function TeamPage() {
  const dispatch = useDispatch();
  const { user, hasPermission } = useAuth();
  const canManage = hasPermission('users:manage');
  const orgId = user?.organizationId;

  const [tab, setTab] = useState('members');
  const [members, setMembers] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [acceptOpen, setAcceptOpen] = useState(false);
  const [empOpen, setEmpOpen] = useState(false);

  const [inviteForm, setInviteForm] = useState({ email: '', role: 'EMPLOYEE' });
  const [acceptToken, setAcceptToken] = useState('');
  const [empForm, setEmpForm] = useState({ name: '', email: '', password: '', role: 'EMPLOYEE' });

  const load = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);
    try {
      const [memRes, invRes] = await Promise.all([
        api.get(`/organizations/${orgId}/members`),
        api.get(`/organizations/${orgId}/invitations`),
      ]);
      setMembers(memRes.data.data || []);
      setInvitations(invRes.data.data || []);
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    } finally {
      setLoading(false);
    }
  }, [orgId, dispatch]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRoleChange = async (memberId, role) => {
    try {
      await api.patch(`/organizations/${orgId}/members/${memberId}`, { role });
      dispatch(addToast({ type: 'success', message: 'Member role updated' }));
      load();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const handleToggleSuspend = async (member) => {
    const nextStatus = member.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await api.patch(`/organizations/${orgId}/members/${member._id}`, { status: nextStatus });
      dispatch(addToast({ type: 'info', message: `Member ${nextStatus.toLowerCase()}` }));
      load();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const handleRemoveMember = async (memberId) => {
    try {
      await api.delete(`/organizations/${orgId}/members/${memberId}`);
      dispatch(addToast({ type: 'info', message: 'Member removed' }));
      load();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post(`/organizations/${orgId}/invitations`, inviteForm);
      const devToken = data.data?.invitationToken;
      dispatch(
        addToast({
          type: 'success',
          message: devToken
            ? `Invitation created (Dev token: ${devToken.slice(0, 12)}...)`
            : 'Invitation sent',
        })
      );
      setInviteOpen(false);
      setInviteForm({ email: '', role: 'EMPLOYEE' });
      load();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const handleRevokeInvite = async (invitationId) => {
    try {
      await api.delete(`/organizations/${orgId}/invitations/${invitationId}`);
      dispatch(addToast({ type: 'info', message: 'Invitation revoked' }));
      load();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const handleAcceptInvite = async (e) => {
    e.preventDefault();
    try {
      await api.post('/organizations/invitations/accept', { token: acceptToken });
      dispatch(addToast({ type: 'success', message: 'Invitation accepted! Switch organizations in the header.' }));
      setAcceptOpen(false);
      setAcceptToken('');
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const handleCreateEmployee = async (e) => {
    e.preventDefault();
    try {
      await api.post('/users', empForm);
      dispatch(addToast({ type: 'success', message: 'Employee created & added to organization' }));
      setEmpOpen(false);
      setEmpForm({ name: '', email: '', password: '', role: 'EMPLOYEE' });
      load();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const memberColumns = [
    { key: 'name', label: 'Name', render: (r) => <span className="font-medium">{r.userId?.name}</span> },
    { key: 'email', label: 'Email', render: (r) => r.userId?.email },
    {
      key: 'role',
      label: 'Role',
      render: (r) =>
        r.role === 'OWNER' || !canManage ? (
          <Badge status="ACTIVE">{r.role}</Badge>
        ) : (
          <div className="w-44">
            <Select
              aria-label={`Role for ${r.userId?.name || 'member'}`}
              value={r.role}
              onChange={(e) => handleRoleChange(r._id, e.target.value)}
              className="!h-8 !py-1 !text-xs"
            >
              {ROLES.map((role) => (
                <option key={role} value={role}>{role}</option>
              ))}
            </Select>
          </div>
        ),
    },
    { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) =>
        canManage && r.role !== 'OWNER' ? (
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleToggleSuspend(r)}
              className="text-xs px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {r.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
            </button>
            <button
              onClick={() => handleRemoveMember(r._id)}
              className="p-1.5 text-slate-400 hover:text-rose-600"
              title="Remove member"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ) : (
          '—'
        ),
    },
  ];

  const inviteColumns = [
    { key: 'email', label: 'Email' },
    { key: 'role', label: 'Role', render: (r) => <Badge status="CONFIRMED">{r.role}</Badge> },
    { key: 'status', label: 'Status', render: (r) => <Badge status={r.status} /> },
    {
      key: 'expiresAt',
      label: 'Expires',
      render: (r) => new Date(r.expiresAt).toLocaleDateString(),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) =>
        canManage && r.status === 'PENDING' ? (
          <button
            onClick={() => handleRevokeInvite(r._id)}
            className="text-xs text-rose-600 hover:underline"
          >
            Revoke
          </button>
        ) : (
          '—'
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Team, Members &amp; Invitations"
        subtitle="Manage organization memberships, role-based access control, and invitations."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setAcceptOpen(true)}>
              Accept Invitation
            </Button>
            {canManage && (
              <>
                <Button variant="accent" size="sm" onClick={() => setInviteOpen(true)}>
                  <Mail className="w-4 h-4" />
                  Invite Member
                </Button>
                <Button variant="primary" size="sm" onClick={() => setEmpOpen(true)}>
                  <Plus className="w-4 h-4" />
                  Add Employee
                </Button>
              </>
            )}
          </>
        }
      />

      {!canManage && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          You have read-only access to team records. Contact an Owner or Admin to modify roles or invitations.
        </div>
      )}

      <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800">
        <button
          onClick={() => setTab('members')}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            tab === 'members'
              ? 'border-teal-600 text-teal-700 dark:text-teal-400'
              : 'border-transparent text-slate-500'
          }`}
        >
          Members ({members.length})
        </button>
        <button
          onClick={() => setTab('invitations')}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            tab === 'invitations'
              ? 'border-teal-600 text-teal-700 dark:text-teal-400'
              : 'border-transparent text-slate-500'
          }`}
        >
          Invitations ({invitations.length})
        </button>
      </div>

      {tab === 'members' ? (
        <>
          <div className="hidden md:block">
            <DataTable columns={memberColumns} data={members} loading={loading} />
          </div>
          <div className="md:hidden space-y-3">
            {loading ? (
              <div className="h-32 bg-white dark:bg-slate-900 rounded-xl border border-[#E5EDF5] dark:border-slate-800 animate-pulse" />
            ) : members.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500 bg-white dark:bg-slate-900 rounded-xl border border-[#E5EDF5] dark:border-slate-800">
                No members found.
              </div>
            ) : (
              members.map((r) => (
                <div
                  key={r._id}
                  className="bg-white dark:bg-slate-900 rounded-xl border border-[#E5EDF5] dark:border-slate-800 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-[#10213F] dark:text-slate-100 truncate">
                        {r.userId?.name}
                      </p>
                      <p className="text-xs text-[#64748B] dark:text-slate-400 truncate">{r.userId?.email}</p>
                    </div>
                    <Badge status={r.status} />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold uppercase tracking-wide text-[#64748B] dark:text-slate-400">
                      Role
                    </label>
                    {r.role === 'OWNER' || !canManage ? (
                      <Badge status="ACTIVE">{r.role}</Badge>
                    ) : (
                      <Select
                        aria-label={`Mobile role for ${r.userId?.name || 'member'}`}
                        value={r.role}
                        onChange={(e) => handleRoleChange(r._id, e.target.value)}
                      >
                        {ROLES.map((role) => (
                          <option key={role} value={role}>{role}</option>
                        ))}
                      </Select>
                    )}
                  </div>

                  {canManage && r.role !== 'OWNER' && (
                    <div className="pt-2 border-t border-[#E5EDF5] dark:border-slate-800 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleSuspend(r)}
                        className="text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        {r.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveMember(r._id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 px-2.5 py-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </>
      ) : (
        <>
          <div className="hidden md:block">
            <DataTable columns={inviteColumns} data={invitations} loading={loading} />
          </div>
          <div className="md:hidden space-y-3">
            {invitations.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500 bg-white dark:bg-slate-900 rounded-xl border border-[#E5EDF5] dark:border-slate-800">
                No invitations found.
              </div>
            ) : (
              invitations.map((r) => (
                <div
                  key={r._id}
                  className="bg-white dark:bg-slate-900 rounded-xl border border-[#E5EDF5] dark:border-slate-800 p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium text-sm text-[#10213F] dark:text-slate-100 truncate">{r.email}</p>
                    <Badge status={r.status} />
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-slate-400">
                    <Badge status="CONFIRMED">{r.role}</Badge>
                    <span>Expires {new Date(r.expiresAt).toLocaleDateString()}</span>
                  </div>
                  {canManage && r.status === 'PENDING' && (
                    <div className="pt-2 border-t border-[#E5EDF5] dark:border-slate-800 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleRevokeInvite(r._id)}
                        className="text-xs font-medium text-rose-600 hover:underline"
                      >
                        Revoke Invitation
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </>
      )}

      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite Team Member">
        <form onSubmit={handleInvite} className="space-y-4">
          <FormField label="Email Address" required>
            <Input
              type="email"
              required
              value={inviteForm.email}
              onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
              placeholder="colleague@company.com"
            />
          </FormField>
          <FormField label="Assigned Role" required>
            <Select
              value={inviteForm.role}
              onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}
            >
              {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </Select>
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setInviteOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent">Send Invitation</Button>
          </div>
        </form>
      </Modal>

      <Modal open={acceptOpen} onClose={() => setAcceptOpen(false)} title="Accept Organization Invitation">
        <form onSubmit={handleAcceptInvite} className="space-y-4">
          <FormField label="Invitation Token" required>
            <Input
              required
              value={acceptToken}
              onChange={(e) => setAcceptToken(e.target.value)}
              placeholder="Paste your invitation token"
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setAcceptOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent">Accept Invitation</Button>
          </div>
        </form>
      </Modal>

      <Modal open={empOpen} onClose={() => setEmpOpen(false)} title="Create Employee Account">
        <form onSubmit={handleCreateEmployee} className="space-y-3.5">
          <FormField label="Full Name" required>
            <Input required value={empForm.name} onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })} />
          </FormField>
          <FormField label="Email" required>
            <Input type="email" required value={empForm.email} onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })} />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Temporary Password" required>
              <Input type="password" minLength={8} required value={empForm.password} onChange={(e) => setEmpForm({ ...empForm, password: e.target.value })} />
            </FormField>
            <FormField label="Role" required>
              <Select value={empForm.role} onChange={(e) => setEmpForm({ ...empForm, role: e.target.value })}>
                {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </Select>
            </FormField>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setEmpOpen(false)}>Cancel</Button>
            <Button type="submit" variant="accent">Create Employee</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
