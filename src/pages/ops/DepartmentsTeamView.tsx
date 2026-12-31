import { Copy, Plus, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { StatusText } from '../../components/StatusText';
import { authFetch } from '../../lib/firebase';

interface Props {
  onToast: (kind: 'ok' | 'err', msg: string) => void;
  canManageDepts: boolean;
  canManageTeam: boolean;
  canInvite: boolean;
}

export function DepartmentsTeamView({ onToast, canManageDepts, canManageTeam, canInvite }: Props) {
  const [subTab, setSubTab] = useState<'departments' | 'team' | 'invites' | 'rbac'>('departments');
  const [departments, setDepartments] = useState<any[]>([]);
  const [team, setTeam] = useState<any[]>([]);
  const [invitations, setInvitations] = useState<any[]>([]);
  const [roles, setRoles] = useState<Array<{ id: string; label: string }>>([]);
  const [roleMatrix, setRoleMatrix] = useState<any[]>([]);

  // Dept form
  const [deptCode, setDeptCode] = useState('');
  const [deptName, setDeptName] = useState('');
  const [deptDesc, setDeptDesc] = useState('');

  // Invite form
  const [invEmail, setInvEmail] = useState('');
  const [invName, setInvName] = useState('');
  const [invRole, setInvRole] = useState('web_developer');
  const [invTitle, setInvTitle] = useState('');
  const [invDeptId, setInvDeptId] = useState('');
  const [invType, setInvType] = useState('full_time');
  const [generatedInviteUrl, setGeneratedInviteUrl] = useState('');

  const inputCls =
    'w-full rounded-md border border-[#D4CDC0] bg-white px-3 py-2 text-sm text-[#0D1726] focus:border-[#1E4E8C] focus:outline-none';

  const loadAll = useCallback(async () => {
    try {
      const [dRes, tRes, pRes] = await Promise.all([
        authFetch('/api/ops/departments'),
        authFetch('/api/ops/team'),
        authFetch('/api/ops/me-permissions'),
      ]);
      if (dRes.ok) {
        const dJson = await dRes.json();
        setDepartments(dJson.departments ?? []);
      }
      if (tRes.ok) {
        const tJson = await tRes.json();
        setTeam(tJson.team ?? []);
        setInvitations(tJson.invitations ?? []);
        setRoles(tJson.roles ?? []);
      }
      if (pRes.ok) {
        const pJson = await pRes.json();
        setRoleMatrix(pJson.allRoles ?? []);
      }
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Failed to load agency structure.');
    }
  }, [onToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleCreateDept(e: FormEvent) {
    e.preventDefault();
    const res = await authFetch('/api/ops/departments', {
      method: 'POST',
      body: JSON.stringify({ code: deptCode, name: deptName, description: deptDesc }),
    });
    const data = await res.json();
    if (!res.ok) {
      onToast('err', data.error || 'Could not create department.');
      return;
    }
    setDeptCode('');
    setDeptName('');
    setDeptDesc('');
    onToast('ok', `Department ${data.department.code} created.`);
    await loadAll();
  }

  async function handleInvite(e: FormEvent) {
    e.preventDefault();
    setGeneratedInviteUrl('');
    const res = await authFetch('/api/ops/invitations', {
      method: 'POST',
      body: JSON.stringify({
        email: invEmail,
        fullName: invName,
        staffRole: invRole,
        jobTitle: invTitle,
        departmentId: invDeptId ? Number(invDeptId) : undefined,
        employmentType: invType,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onToast('err', data.error || 'Could not create invitation.');
      return;
    }
    const fullUrl = `${window.location.origin}/#${data.invitePath}`;
    setGeneratedInviteUrl(fullUrl);
    setInvEmail('');
    setInvName('');
    setInvTitle('');
    onToast('ok', 'Invitation link generated securely (valid 7 days).');
    await loadAll();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 border-b border-[#E5E0D6] pb-3">
        {[
          { id: 'departments', label: `Departments (${departments.length})` },
          { id: 'team', label: `Team Directory (${team.length})` },
          { id: 'invites', label: `Invitations (${invitations.length})` },
          { id: 'rbac', label: 'Role Permission Matrix' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as typeof subTab)}
            className={`px-4 py-2 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
              subTab === t.id
                ? 'bg-[#0D1C33] text-white'
                : 'bg-white border border-[#E5E0D6] text-[#364354] hover:bg-[#FAF9F6]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'departments' && (
        <div className="space-y-6">
          {canManageDepts && (
            <form onSubmit={handleCreateDept} className="bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-[#0D1C33]">Add Expandable Department</h3>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await authFetch('/api/ops/bootstrap', { method: 'POST' });
                    if (res.ok) {
                      onToast('ok', 'All 18 default divisions (A–R) synced.');
                      await loadAll();
                    }
                  }}
                  className="text-xs font-semibold text-[#1E4E8C] hover:underline cursor-pointer"
                >
                  Sync Default A–R Divisions
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input value={deptCode} onChange={(e) => setDeptCode(e.target.value)} placeholder="Code (e.g. S)" className={inputCls} required />
                <input value={deptName} onChange={(e) => setDeptName(e.target.value)} placeholder="Department Name *" className={inputCls} required />
                <input value={deptDesc} onChange={(e) => setDeptDesc(e.target.value)} placeholder="Description" className={`${inputCls} sm:col-span-2`} />
              </div>
              <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer">
                <Plus className="w-3.5 h-3.5" />
                Create Department
              </button>
            </form>
          )}

          <div className="bg-white border border-[#E5E0D6] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#FAF9F6] border-b border-[#E5E0D6] text-xs font-semibold text-[#435061]">
                  <tr>
                    <th className="py-3 px-4">Code</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Head</th>
                    <th className="py-3 px-4">Staff</th>
                    <th className="py-3 px-4">Projects</th>
                    <th className="py-3 px-4">Revenue Paid</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE6]">
                  {departments.length === 0 ? (
                    <tr><td colSpan={7} className="p-6 text-[#667080]">No departments seeded yet. Click Sync Default A–R Divisions above.</td></tr>
                  ) : departments.map((d) => (
                    <tr key={d.id}>
                      <td className="py-3 px-4 font-mono text-xs font-bold text-[#1E4E8C]">{d.code}</td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#0D1C33]">{d.name}</p>
                        <p className="text-xs text-[#667080] truncate max-w-xs">{d.description}</p>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {canManageDepts ? (
                          <select
                            value={d.headProfileId ?? ''}
                            onChange={async (e) => {
                              await authFetch(`/api/ops/departments/${d.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ headProfileId: e.target.value ? Number(e.target.value) : null }),
                              });
                              await loadAll();
                            }}
                            className="rounded border border-[#D4CDC0] px-2 py-1 text-xs"
                          >
                            <option value="">Unassigned</option>
                            {team.map((m) => (
                              <option key={m.id} value={m.id}>{m.fullName || m.email}</option>
                            ))}
                          </select>
                        ) : (
                          d.headName || '—'
                        )}
                      </td>
                      <td className="py-3 px-4 tabular-nums">{d.staffCount}</td>
                      <td className="py-3 px-4 tabular-nums">{d.activeProjectCount} / {d.projectCount}</td>
                      <td className="py-3 px-4 tabular-nums font-medium">
                        {d.revenuePaid !== null ? `$${Number(d.revenuePaid).toLocaleString()}` : 'Restricted'}
                      </td>
                      <td className="py-3 px-4">
                        {canManageDepts ? (
                          <button
                            type="button"
                            onClick={async () => {
                              await authFetch(`/api/ops/departments/${d.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ isActive: !d.isActive }),
                              });
                              await loadAll();
                            }}
                            className="text-xs font-semibold text-[#1E4E8C] cursor-pointer"
                          >
                            {d.isActive ? 'Active' : 'Inactive'}
                          </button>
                        ) : (
                          <StatusText status={d.isActive ? 'active' : 'cancelled'} />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'team' && (
        <div className="bg-white border border-[#E5E0D6] rounded-lg overflow-hidden">
          <div className="p-4 bg-[#FAF9F6] border-b border-[#E5E0D6] text-xs text-[#435061]">
            Contextual Performance Metrics: Raw task counts are paired with overdue status, managed projects, and estimated vs actual hours so managers evaluate workload fairly.
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#FAF9F6] border-b border-[#E5E0D6] text-xs font-semibold text-[#435061]">
                <tr>
                  <th className="py-3 px-4">Member</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Workload</th>
                  <th className="py-3 px-4">Hours (Act / Est)</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6]">
                {team.map((m) => (
                  <tr key={m.id}>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#0D1C33]">{m.fullName || '—'}</p>
                      <p className="text-xs text-[#667080]">{m.email} {m.staffIdCode ? `· ${m.staffIdCode}` : ''}</p>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {canManageTeam ? (
                        <select
                          value={m.staffRole || 'project_manager'}
                          onChange={async (e) => {
                            const res = await authFetch(`/api/ops/team/${m.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ staffRole: e.target.value }),
                            });
                            if (!res.ok) {
                              const j = await res.json();
                              onToast('err', j.error || 'Role update failed.');
                            } else {
                              onToast('ok', 'Role updated.');
                              await loadAll();
                            }
                          }}
                          className="rounded border border-[#D4CDC0] px-2 py-1 text-xs"
                        >
                          {roles.map((r) => (
                            <option key={r.id} value={r.id}>{r.label}</option>
                          ))}
                        </select>
                      ) : (
                        m.staffRole?.replace(/_/g, ' ')
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {canManageTeam ? (
                        <select
                          value={m.departmentId ?? ''}
                          onChange={async (e) => {
                            await authFetch(`/api/ops/team/${m.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ departmentId: e.target.value ? Number(e.target.value) : null }),
                            });
                            await loadAll();
                          }}
                          className="rounded border border-[#D4CDC0] px-2 py-1 text-xs"
                        >
                          <option value="">Unassigned</option>
                          {departments.map((d) => (
                            <option key={d.id} value={d.id}>{d.code}. {d.name}</option>
                          ))}
                        </select>
                      ) : (
                        m.departmentName || '—'
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs tabular-nums">
                      {m.metrics.openTasks} open · {m.metrics.completedTasks} done ·{' '}
                      <span className={m.metrics.overdueTasks > 0 ? 'text-red-700 font-semibold' : ''}>
                        {m.metrics.overdueTasks} overdue
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs tabular-nums">
                      {m.metrics.actualHours}h / {m.metrics.estimatedHours}h
                    </td>
                    <td className="py-3 px-4">
                      <StatusText status={m.isActive ? 'active' : 'cancelled'} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'invites' && (
        <div className="space-y-6">
          {canInvite && (
            <form onSubmit={handleInvite} className="bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-4">
              <h3 className="font-display text-base font-bold text-[#0D1C33]">Invite Staff or Contractor</h3>
              <p className="text-xs text-[#667080]">
                Invitation tokens are hashed (SHA-256) before storage. Outbound email delivery requires SMTP setup; share the generated link securely below.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input type="email" value={invEmail} onChange={(e) => setInvEmail(e.target.value)} placeholder="Staff email *" className={inputCls} required />
                <input value={invName} onChange={(e) => setInvName(e.target.value)} placeholder="Full name" className={inputCls} />
                <input value={invTitle} onChange={(e) => setInvTitle(e.target.value)} placeholder="Job title" className={inputCls} />
                <select value={invRole} onChange={(e) => setInvRole(e.target.value)} className={inputCls}>
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>{r.label}</option>
                  ))}
                </select>
                <select value={invDeptId} onChange={(e) => setInvDeptId(e.target.value)} className={inputCls}>
                  <option value="">Assign Department (optional)</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.code}. {d.name}</option>
                  ))}
                </select>
                <select value={invType} onChange={(e) => setInvType(e.target.value)} className={inputCls}>
                  <option value="full_time">Full-time employee</option>
                  <option value="part_time">Part-time employee</option>
                  <option value="contractor">Contractor / Freelancer</option>
                </select>
              </div>
              <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer">
                Generate Secure Invite Link
              </button>

              {generatedInviteUrl && (
                <div className="p-3 bg-[#FAF9F6] border border-[#E5E0D6] rounded-md flex flex-wrap items-center justify-between gap-2 text-xs">
                  <code className="text-[#0D1C33] break-all">{generatedInviteUrl}</code>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(generatedInviteUrl);
                      onToast('ok', 'Invite link copied.');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#1E4E8C] text-white cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    Copy
                  </button>
                </div>
              )}
            </form>
          )}

          <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6] text-sm">
            {invitations.length === 0 ? (
              <p className="p-6 text-[#667080]">No staff invitations created yet.</p>
            ) : invitations.map((inv) => (
              <div key={inv.id} className="p-4 flex flex-wrap justify-between items-center gap-3">
                <div>
                  <p className="font-semibold text-[#0D1C33]">{inv.email} — {inv.staffRole.replace(/_/g, ' ')}</p>
                  <p className="text-xs text-[#667080]">Expires {new Date(inv.expiresAt).toLocaleDateString()} · {inv.employmentType}</p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusText status={inv.status} />
                  {inv.status === 'pending' && canInvite && (
                    <button
                      type="button"
                      onClick={async () => {
                        await authFetch(`/api/ops/invitations/${inv.id}/revoke`, { method: 'POST' });
                        await loadAll();
                      }}
                      className="text-xs font-semibold text-red-700 cursor-pointer"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'rbac' && (
        <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6]">
          <div className="p-4 bg-[#FAF9F6] flex items-center gap-2 text-xs font-semibold text-[#0D1C33]">
            <ShieldCheck className="w-4 h-4 text-[#1E4E8C]" />
            Server-Enforced Role Permission Matrix
          </div>
          {roleMatrix.map((entry) => (
            <div key={entry.role} className="p-4 space-y-1.5">
              <p className="text-sm font-bold text-[#0D1C33]">{entry.label}</p>
              <p className="text-xs text-[#435061] leading-relaxed">
                {entry.permissions.join(' · ')}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
