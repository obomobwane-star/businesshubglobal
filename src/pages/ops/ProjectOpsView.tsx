import { Plus } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { StatusText } from '../../components/StatusText';
import { authFetch } from '../../lib/firebase';

const STAGE_LABELS: Record<string, string> = {
  new_contract: '1. New Contract',
  internal_review: '2. Internal Review',
  planning: '3. Planning',
  resource_assignment: '4. Resource Assignment',
  production: '5. Production',
  internal_qa: '6. Internal QA',
  client_preview: '7. Client Preview',
  client_feedback: '8. Client Feedback',
  revisions: '9. Revisions',
  final_approval: '10. Final Approval',
  delivery: '11. Delivery',
  completion: '12. Completion',
  maintenance: '13. Maintenance',
};

interface Props {
  onToast: (kind: 'ok' | 'err', msg: string) => void;
  canManage: boolean;
}

export function ProjectOpsView({ onToast, canManage }: Props) {
  const [projects, setProjects] = useState<any[]>([]);
  const [stages, setStages] = useState<string[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [team, setTeam] = useState<any[]>([]);
  const [viewMode, setViewMode] = useState<'table' | 'pipeline'>('table');

  // Create form
  const [clientId, setClientId] = useState('');
  const [name, setName] = useState('');
  const [deptId, setDeptId] = useState('');
  const [managerId, setManagerId] = useState('');
  const [priority, setPriority] = useState('medium');
  const [budget, setBudget] = useState('0');
  const [estCost, setEstCost] = useState('0');
  const [dueDate, setDueDate] = useState('');

  const inputCls = 'w-full rounded-md border border-[#D4CDC0] bg-white px-3 py-2 text-sm focus:border-[#1E4E8C] focus:outline-none';

  const load = useCallback(async () => {
    const [pRes, cRes, dRes, tRes] = await Promise.all([
      authFetch('/api/ops/projects'),
      authFetch('/api/ops/clients-list'),
      authFetch('/api/ops/departments'),
      authFetch('/api/ops/team'),
    ]);
    if (pRes.ok) {
      const pj = await pRes.json();
      setProjects(pj.projects ?? []);
      setStages(pj.stages ?? Object.keys(STAGE_LABELS));
    }
    if (cRes.ok) setClients((await cRes.json()).clients ?? []);
    if (dRes.ok) setDepartments((await dRes.json()).departments ?? []);
    if (tRes.ok) setTeam((await tRes.json()).team ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    const res = await authFetch('/api/ops/projects', {
      method: 'POST',
      body: JSON.stringify({
        clientId: Number(clientId),
        name,
        departmentId: deptId ? Number(deptId) : undefined,
        managerId: managerId ? Number(managerId) : undefined,
        priority,
        projectBudget: budget,
        estimatedCost: estCost,
        expectedCompletionDate: dueDate,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onToast('err', data.error || 'Could not create project.');
      return;
    }
    setName('');
    setBudget('0');
    setEstCost('0');
    onToast('ok', `Project ${data.project.projectRef} created.`);
    await load();
  }

  return (
    <div className="space-y-6">
      {canManage && (
        <form onSubmit={handleCreate} className="bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-4">
          <h3 className="font-display text-base font-bold text-[#0D1C33]">Create Operational Project</h3>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select value={clientId} onChange={(e) => setClientId(e.target.value)} className={inputCls} required>
              <option value="">Select Client *</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.fullName || c.email}</option>)}
            </select>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Project Name *" className={inputCls} required />
            <select value={deptId} onChange={(e) => setDeptId(e.target.value)} className={inputCls}>
              <option value="">Department</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.code}. {d.name}</option>)}
            </select>
            <select value={managerId} onChange={(e) => setManagerId(e.target.value)} className={inputCls}>
              <option value="">Project Manager</option>
              {team.map((m) => <option key={m.id} value={m.id}>{m.fullName || m.email}</option>)}
            </select>
            <select value={priority} onChange={(e) => setPriority(e.target.value)} className={inputCls}>
              <option value="low">Priority: Low</option>
              <option value="medium">Priority: Medium</option>
              <option value="high">Priority: High</option>
              <option value="critical">Priority: Critical</option>
            </select>
            <input type="number" step="0.01" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="Budget ($)" className={inputCls} />
            <input type="number" step="0.01" value={estCost} onChange={(e) => setEstCost(e.target.value)} placeholder="Est. Internal Cost ($)" className={inputCls} />
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputCls} />
          </div>
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer">
            <Plus className="w-3.5 h-3.5" />
            Launch Project
          </button>
        </form>
      )}

      <div className="flex gap-2">
        <button type="button" onClick={() => setViewMode('table')} className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${viewMode === 'table' ? 'bg-[#0D1C33] text-white' : 'bg-white border border-[#E5E0D6]'}`}>Table View</button>
        <button type="button" onClick={() => setViewMode('pipeline')} className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${viewMode === 'pipeline' ? 'bg-[#0D1C33] text-white' : 'bg-white border border-[#E5E0D6]'}`}>13-Stage Board</button>
      </div>

      {viewMode === 'table' ? (
        <div className="bg-white border border-[#E5E0D6] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#FAF9F6] border-b border-[#E5E0D6] text-xs font-semibold text-[#435061]">
                <tr>
                  <th className="py-3 px-4">Project</th>
                  <th className="py-3 px-4">Stage (1–13)</th>
                  <th className="py-3 px-4">Health</th>
                  <th className="py-3 px-4">Progress</th>
                  <th className="py-3 px-4">Budget / Cost</th>
                  <th className="py-3 px-4">Due Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6]">
                {projects.length === 0 ? (
                  <tr><td colSpan={6} className="p-6 text-[#667080]">No projects found for your access scope.</td></tr>
                ) : projects.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-4">
                      <p className="font-mono text-[11px] text-[#667080]">{p.projectRef} · {p.clientName || p.clientEmail}</p>
                      <p className="font-semibold text-[#0D1C33]">{p.name}</p>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={p.stage || 'new_contract'}
                        onChange={async (e) => {
                          const res = await authFetch(`/api/ops/projects/${p.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ stage: e.target.value }),
                          });
                          if (res.ok) {
                            onToast('ok', `Moved ${p.projectRef} to ${STAGE_LABELS[e.target.value] ?? e.target.value}.`);
                            await load();
                          }
                        }}
                        className="rounded border border-[#D4CDC0] px-2 py-1 text-xs"
                      >
                        {stages.map((s) => <option key={s} value={s}>{STAGE_LABELS[s] ?? s}</option>)}
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={p.internalStatus || 'on_track'}
                        onChange={async (e) => {
                          await authFetch(`/api/ops/projects/${p.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ internalStatus: e.target.value }),
                          });
                          await load();
                        }}
                        className="rounded border border-[#D4CDC0] px-2 py-1 text-xs"
                      >
                        {['on_track', 'at_risk', 'delayed', 'blocked'].map((h) => (
                          <option key={h} value={h}>{h.replace(/_/g, ' ')}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        defaultValue={p.progressPct}
                        onBlur={async (e) => {
                          await authFetch(`/api/ops/projects/${p.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ progressPct: Number(e.target.value) }),
                          });
                          await load();
                        }}
                        className="w-16 rounded border border-[#D4CDC0] px-2 py-1 text-xs tabular-nums"
                      />%
                    </td>
                    <td className="py-3 px-4 text-xs tabular-nums">
                      {p.projectBudget !== null ? `$${p.projectBudget} / $${p.estimatedCost}` : 'Restricted'}
                    </td>
                    <td className="py-3 px-4 text-xs tabular-nums text-[#435061]">{p.expectedCompletionDate || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {stages.map((s) => {
            const colProjects = projects.filter((p) => (p.stage || 'new_contract') === s);
            return (
              <div key={s} className="min-w-[230px] bg-[#F2EFE9] rounded-lg p-3 space-y-2 shrink-0">
                <p className="text-xs font-bold text-[#0D1C33] flex justify-between">
                  <span>{STAGE_LABELS[s] ?? s}</span>
                  <span className="font-mono text-[#667080]">{colProjects.length}</span>
                </p>
                {colProjects.map((p) => (
                  <div key={p.id} className="bg-white border border-[#E5E0D6] rounded p-3 space-y-1">
                    <p className="font-mono text-[10px] text-slate-400">{p.projectRef}</p>
                    <p className="text-xs font-semibold text-[#0D1C33]">{p.name}</p>
                    <StatusText status={p.internalStatus || 'on_track'} />
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
