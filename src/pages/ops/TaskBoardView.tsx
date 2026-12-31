import { Plus } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { StatusText } from '../../components/StatusText';
import { authFetch } from '../../lib/firebase';

const STATUS_LABELS: Record<string, string> = {
  backlog: 'Backlog',
  todo: 'To Do',
  in_progress: 'In Progress',
  waiting: 'Waiting',
  under_review: 'Under Review',
  revision_required: 'Revision Req',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

interface Props {
  onToast: (kind: 'ok' | 'err', msg: string) => void;
  canManage: boolean;
}

export function TaskBoardView({ onToast, canManage }: Props) {
  const [tasks, setTasks] = useState<any[]>([]);
  const [statuses, setStatuses] = useState<string[]>(Object.keys(STATUS_LABELS));
  const [projects, setProjects] = useState<any[]>([]);
  const [team, setTeam] = useState<any[]>([]);
  const [viewMode, setViewMode] = useState<'kanban' | 'list' | 'calendar'>('kanban');
  const [selectedTask, setSelectedTask] = useState<any | null>(null);
  const [comments, setComments] = useState<any[]>([]);
  const [newComment, setNewComment] = useState('');

  // Create form
  const [projectId, setProjectId] = useState('');
  const [title, setTitle] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [priority, setPriority] = useState('medium');
  const [dueDate, setDueDate] = useState('');
  const [estHours, setEstHours] = useState('2');

  const inputCls = 'w-full rounded-md border border-[#D4CDC0] bg-white px-3 py-2 text-sm focus:border-[#1E4E8C] focus:outline-none';

  const load = useCallback(async () => {
    const [tRes, pRes, tmRes] = await Promise.all([
      authFetch('/api/ops/tasks'),
      authFetch('/api/ops/projects'),
      authFetch('/api/ops/team'),
    ]);
    if (tRes.ok) {
      const tj = await tRes.json();
      setTasks(tj.tasks ?? []);
      if (Array.isArray(tj.statuses)) setStatuses(tj.statuses);
    }
    if (pRes.ok) setProjects((await pRes.json()).projects ?? []);
    if (tmRes.ok) setTeam((await tmRes.json()).team ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function openComments(task: any) {
    setSelectedTask(task);
    const res = await authFetch(`/api/ops/tasks/${task.id}/comments`);
    if (res.ok) setComments((await res.json()).comments ?? []);
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    const res = await authFetch('/api/ops/tasks', {
      method: 'POST',
      body: JSON.stringify({
        projectId: Number(projectId),
        title,
        assignedTo: assignedTo ? Number(assignedTo) : undefined,
        priority,
        dueDate,
        estimatedHours: estHours,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onToast('err', data.error || 'Failed to create task.');
      return;
    }
    setTitle('');
    onToast('ok', 'Task added to board.');
    await load();
  }

  return (
    <div className="space-y-6">
      {canManage && (
        <form onSubmit={handleCreate} className="bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-4">
          <h3 className="font-display text-base font-bold text-[#0D1C33]">Create Internal Task</h3>
          <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={inputCls} required>
              <option value="">Project *</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.projectRef} — {p.name}</option>)}
            </select>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Task title *" className={`${inputCls} sm:col-span-2`} required />
            <select value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)} className={inputCls}>
              <option value="">Assign Staff</option>
              {team.map((m) => <option key={m.id} value={m.id}>{m.fullName || m.email}</option>)}
            </select>
            <select value={priority} onChange={(e) => setPriority(e.target.value)} className={inputCls}>
              {['low', 'medium', 'high', 'urgent'].map((pr) => <option key={pr} value={pr}>{pr}</option>)}
            </select>
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputCls} />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <input type="number" step="0.5" value={estHours} onChange={(e) => setEstHours(e.target.value)} placeholder="Est. hrs" className="w-28 rounded-md border border-[#D4CDC0] px-3 py-1.5 text-sm" />
            <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer">
              <Plus className="w-3.5 h-3.5" />
              Add Task
            </button>
          </div>
        </form>
      )}

      <div className="flex gap-2">
        {(['kanban', 'list', 'calendar'] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setViewMode(m)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize cursor-pointer ${viewMode === m ? 'bg-[#0D1C33] text-white' : 'bg-white border border-[#E5E0D6]'}`}
          >
            {m} View
          </button>
        ))}
      </div>

      {viewMode === 'kanban' && (
        <div className="flex gap-3 overflow-x-auto pb-4">
          {statuses.map((st) => {
            const col = tasks.filter((t) => t.status === st);
            return (
              <div key={st} className="min-w-[225px] bg-[#F2EFE9] rounded-lg p-3 space-y-2 shrink-0">
                <p className="text-xs font-bold text-[#0D1C33] flex justify-between">
                  <span>{STATUS_LABELS[st] ?? st}</span>
                  <span className="font-mono text-[#667080]">{col.length}</span>
                </p>
                {col.map((t) => (
                  <div key={t.id} className="bg-white border border-[#E5E0D6] rounded p-3 space-y-2">
                    <p className="font-mono text-[10px] text-slate-400">{t.projectRef} · {t.priority}</p>
                    <button type="button" onClick={() => void openComments(t)} className="text-left text-xs font-semibold text-[#0D1C33] hover:text-[#1E4E8C] cursor-pointer">
                      {t.title}
                    </button>
                    <p className="text-[11px] text-[#667080]">{t.assigneeName || 'Unassigned'} {t.dueDate ? `· ${t.dueDate}` : ''}</p>
                    <select
                      value={t.status}
                      onChange={async (e) => {
                        await authFetch(`/api/ops/tasks/${t.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ status: e.target.value }),
                        });
                        await load();
                      }}
                      className="w-full rounded border border-[#D4CDC0] px-1.5 py-1 text-[11px]"
                    >
                      {statuses.map((opt) => <option key={opt} value={opt}>{STATUS_LABELS[opt] ?? opt}</option>)}
                    </select>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {viewMode === 'list' && (
        <div className="bg-white border border-[#E5E0D6] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#FAF9F6] border-b border-[#E5E0D6] text-xs font-semibold text-[#435061]">
                <tr>
                  <th className="py-3 px-4">Task</th>
                  <th className="py-3 px-4">Project</th>
                  <th className="py-3 px-4">Assignee</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Hours (Act/Est)</th>
                  <th className="py-3 px-4">Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6]">
                {tasks.map((t) => (
                  <tr key={t.id}>
                    <td className="py-3 px-4">
                      <button type="button" onClick={() => void openComments(t)} className="font-semibold text-[#0D1C33] hover:text-[#1E4E8C] cursor-pointer text-left">
                        {t.title}
                      </button>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs">{t.projectRef}</td>
                    <td className="py-3 px-4 text-xs">{t.assigneeName || 'Unassigned'}</td>
                    <td className="py-3 px-4"><StatusText status={t.status} /></td>
                    <td className="py-3 px-4 text-xs tabular-nums">{t.actualHours} / {t.estimatedHours}h</td>
                    <td className="py-3 px-4 text-xs tabular-nums">{t.dueDate || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {viewMode === 'calendar' && (
        <div className="bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-3">
          <h4 className="font-display text-sm font-bold text-[#0D1C33]">Task Schedule by Due Date</h4>
          {tasks.filter((t) => t.dueDate).length === 0 ? (
            <p className="text-sm text-[#667080]">No tasks have due dates assigned yet.</p>
          ) : (
            <div className="divide-y divide-[#EFECE6] text-sm">
              {[...tasks]
                .filter((t) => t.dueDate)
                .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
                .map((t) => (
                  <div key={t.id} className="py-2.5 flex justify-between gap-4">
                    <div>
                      <span className="font-mono text-xs font-semibold text-[#1E4E8C] mr-3 tabular-nums">{t.dueDate}</span>
                      <span className="font-medium text-[#0D1C33]">{t.title}</span>
                      <span className="text-xs text-slate-400 ml-2">{t.assigneeName}</span>
                    </div>
                    <StatusText status={t.status} />
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {selectedTask && (
        <div className="bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-4">
          <div className="flex justify-between items-center">
            <h4 className="font-display text-base font-bold text-[#0D1C33]">
              Task Discussion: {selectedTask.title}
            </h4>
            <button type="button" onClick={() => setSelectedTask(null)} className="text-xs text-[#667080] cursor-pointer">Close</button>
          </div>
          <div className="space-y-2 max-h-56 overflow-y-auto">
            {comments.length === 0 ? (
              <p className="text-xs text-slate-400">No comments yet.</p>
            ) : comments.map((c) => (
              <div key={c.id} className="p-2.5 rounded bg-[#FAF9F6] text-xs">
                <p className="font-semibold text-[#0D1C33]">{c.authorName || c.authorEmail}</p>
                <p className="text-[#364354] mt-0.5">{c.body}</p>
              </div>
            ))}
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newComment.trim()) return;
              await authFetch(`/api/ops/tasks/${selectedTask.id}/comments`, {
                method: 'POST',
                body: JSON.stringify({ body: newComment }),
              });
              setNewComment('');
              await openComments(selectedTask);
            }}
            className="flex gap-2"
          >
            <input value={newComment} onChange={(e) => setNewComment(e.target.value)} placeholder="Add comment..." className={inputCls} />
            <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-md bg-[#0D1C33] text-white cursor-pointer whitespace-nowrap">Post</button>
          </form>
        </div>
      )}
    </div>
  );
}
