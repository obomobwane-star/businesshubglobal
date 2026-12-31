import { Download, Play, Plus } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { authFetch } from '../../lib/firebase';
import { downloadOpsCsv } from '../../lib/opsExport';

interface Props {
  onToast: (kind: 'ok' | 'err', msg: string) => void;
  defaultTab?: 'comms' | 'automations' | 'reports';
  canManageAnnouncements: boolean;
  canViewAutomations: boolean;
  canManageAutomations: boolean;
  canExportReports: boolean;
  canViewFinance: boolean;
}

export function InternalCommsAutomationView({
  onToast,
  defaultTab = 'comms',
  canManageAnnouncements,
  canViewAutomations,
  canManageAutomations,
  canExportReports,
  canViewFinance,
}: Props) {
  const [subTab, setSubTab] = useState<'comms' | 'automations' | 'reports'>(defaultTab);
  const [channels, setChannels] = useState<any[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<any | null>(null);
  const [msgs, setMsgs] = useState<any[]>([]);
  const [msgText, setMsgText] = useState('');
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');

  const [rules, setRules] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);

  const inputCls = 'w-full rounded-md border border-[#D4CDC0] bg-white px-3 py-2 text-sm focus:border-[#1E4E8C] focus:outline-none';

  const loadComms = useCallback(async () => {
    const r = await authFetch('/api/ops/comms');
    if (r.ok) {
      const j = await r.json();
      setChannels(j.channels ?? []);
      setAnnouncements(j.announcements ?? []);
      if (!selectedChannel && j.channels?.length > 0) {
        setSelectedChannel(j.channels[0]);
      }
    }
  }, [selectedChannel]);

  const loadAutomations = useCallback(async () => {
    const r = await authFetch('/api/ops/automations');
    if (r.ok) {
      const j = await r.json();
      setRules(j.rules ?? []);
      setLogs(j.logs ?? []);
    }
  }, []);

  useEffect(() => {
    if (subTab === 'comms') void loadComms();
    if (subTab === 'automations' && canViewAutomations) void loadAutomations();
  }, [subTab, loadComms, loadAutomations, canViewAutomations]);

  useEffect(() => {
    if (!selectedChannel) return;
    void (async () => {
      const r = await authFetch(`/api/ops/comms/channels/${selectedChannel.id}/messages`);
      if (r.ok) setMsgs((await r.json()).messages ?? []);
    })();
  }, [selectedChannel]);

  async function handlePostAnnouncement(e: FormEvent) {
    e.preventDefault();
    const res = await authFetch('/api/ops/comms/announcements', {
      method: 'POST',
      body: JSON.stringify({ title: annTitle, body: annBody, priority: 'important' }),
    });
    if (res.ok) {
      setAnnTitle('');
      setAnnBody('');
      onToast('ok', 'Announcement posted.');
      await loadComms();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 border-b border-[#E5E0D6] pb-3">
        <button type="button" onClick={() => setSubTab('comms')} className={`px-4 py-2 text-xs font-semibold rounded-md cursor-pointer ${subTab === 'comms' ? 'bg-[#0D1C33] text-white' : 'bg-white border border-[#E5E0D6]'}`}>
          Internal Team Comms
        </button>
        {canViewAutomations && (
          <button type="button" onClick={() => setSubTab('automations')} className={`px-4 py-2 text-xs font-semibold rounded-md cursor-pointer ${subTab === 'automations' ? 'bg-[#0D1C33] text-white' : 'bg-white border border-[#E5E0D6]'}`}>
            Automation Engine
          </button>
        )}
        {canExportReports && (
          <button type="button" onClick={() => setSubTab('reports')} className={`px-4 py-2 text-xs font-semibold rounded-md cursor-pointer ${subTab === 'reports' ? 'bg-[#0D1C33] text-white' : 'bg-white border border-[#E5E0D6]'}`}>
            Reports &amp; Exports
          </button>
        )}
      </div>

      {subTab === 'comms' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 bg-white border border-[#E5E0D6] rounded-lg p-4 space-y-2">
              <p className="text-xs font-bold text-[#0D1C33] mb-2">Internal Channels (Isolated from Clients)</p>
              {channels.length === 0 ? (
                <p className="text-xs text-[#667080]">Click Init Depts &amp; Rules in Control Center to seed default channels.</p>
              ) : channels.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedChannel(c)}
                  className={`w-full text-left px-3 py-2 text-sm rounded cursor-pointer ${selectedChannel?.id === c.id ? 'bg-[#0D1C33] text-white' : 'hover:bg-[#FAF9F6] text-[#364354]'}`}
                >
                  # {c.name}
                </button>
              ))}
            </div>

            <div className="lg:col-span-8 bg-white border border-[#E5E0D6] rounded-lg p-5 flex flex-col gap-4">
              <h4 className="font-display text-sm font-bold text-[#0D1C33]">
                {selectedChannel ? `# ${selectedChannel.name}` : 'Select a channel'}
              </h4>
              <div className="space-y-2 max-h-64 overflow-y-auto flex-1">
                {msgs.length === 0 ? (
                  <p className="text-xs text-slate-400">No internal messages yet.</p>
                ) : msgs.map((m) => (
                  <div key={m.id} className="p-2.5 bg-[#FAF9F6] rounded text-xs">
                    <p className="font-semibold text-[#0D1C33]">{m.senderName || m.senderEmail}</p>
                    <p className="text-[#364354] mt-0.5">{m.body}</p>
                  </div>
                ))}
              </div>
              {selectedChannel && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!msgText.trim()) return;
                    await authFetch(`/api/ops/comms/channels/${selectedChannel.id}/messages`, {
                      method: 'POST',
                      body: JSON.stringify({ body: msgText }),
                    });
                    setMsgText('');
                    const r = await authFetch(`/api/ops/comms/channels/${selectedChannel.id}/messages`);
                    if (r.ok) setMsgs((await r.json()).messages ?? []);
                  }}
                  className="flex gap-2"
                >
                  <input value={msgText} onChange={(e) => setMsgText(e.target.value)} placeholder="Message internal team..." className={inputCls} />
                  <button type="submit" className="px-4 py-2 text-xs font-semibold rounded-md bg-[#0D1C33] text-white cursor-pointer">Send</button>
                </form>
              )}
            </div>
          </div>

          <div className="bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-4">
            <h4 className="font-display text-base font-bold text-[#0D1C33]">Company &amp; Department Announcements</h4>
            {canManageAnnouncements && (
              <form onSubmit={handlePostAnnouncement} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} placeholder="Title *" className={inputCls} required />
                <input value={annBody} onChange={(e) => setAnnBody(e.target.value)} placeholder="Announcement message *" className={`${inputCls} sm:col-span-2`} required />
                <button type="submit" className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#0D1C33] text-white cursor-pointer">
                  <Plus className="w-3.5 h-3.5" />
                  Post
                </button>
              </form>
            )}
            <div className="divide-y divide-[#EFECE6] text-sm">
              {announcements.length === 0 ? (
                <p className="text-[#667080] text-xs">No announcements posted yet.</p>
              ) : announcements.map((a) => (
                <div key={a.id} className="py-3">
                  <p className="font-semibold text-[#0D1C33]">{a.title}</p>
                  <p className="text-xs text-[#435061] mt-0.5">{a.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'automations' && canViewAutomations && (
        <div className="space-y-6">
          <div className="flex justify-between items-center bg-white border border-[#E5E0D6] rounded-lg p-4">
            <p className="text-xs text-[#435061]">
              All automation workflows are configurable and auditable in PostgreSQL.
            </p>
            {canManageAutomations && (
              <button
                type="button"
                onClick={async () => {
                  const res = await authFetch('/api/ops/automations/run-checks', { method: 'POST' });
                  const j = await res.json();
                  if (res.ok) {
                    onToast('ok', `Checks complete: ${j.deadlineAlertsSent} deadline alert(s), ${j.renewalOpportunitiesCreated} renewal opp(s).`);
                    await loadAutomations();
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Run Deadline &amp; Renewal Checks Now
              </button>
            )}
          </div>

          <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6] text-sm">
            {rules.map((r) => (
              <div key={r.id} className="p-4 flex flex-wrap justify-between items-center gap-4">
                <div>
                  <p className="font-semibold text-[#0D1C33]">{r.name}</p>
                  <p className="text-xs text-[#667080]">{r.description}</p>
                  <p className="text-[11px] font-mono text-slate-400 mt-1">Runs: {r.runCount} · Trigger: {r.triggerEvent}</p>
                </div>
                {canManageAutomations && (
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={r.isEnabled}
                      onChange={async (e) => {
                        await authFetch(`/api/ops/automations/${r.id}`, { method: 'PATCH', body: JSON.stringify({ isEnabled: e.target.checked }) });
                        await loadAutomations();
                      }}
                    />
                    {r.isEnabled ? 'Enabled' : 'Disabled'}
                  </label>
                )}
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-2 text-xs">
            <h4 className="font-display text-sm font-bold text-[#0D1C33]">Automation Execution Log</h4>
            {logs.length === 0 ? (
              <p className="text-[#667080]">No automation runs logged yet.</p>
            ) : logs.map((l) => (
              <div key={l.id} className="py-2 border-b border-slate-100 flex justify-between gap-4">
                <div>
                  <span className="font-mono text-[#1E4E8C] mr-2">{l.ruleKey}</span>
                  <span className="text-[#364354]">{l.summary}</span>
                </div>
                <span className="text-slate-400 tabular-nums shrink-0">{new Date(l.createdAt).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'reports' && canExportReports && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { id: 'projects', label: 'Project Completion & Ops Report', finance: false },
            { id: 'leads', label: 'CRM Leads & Pipeline Report', finance: false },
            { id: 'contracts', label: 'Contracts & Renewals Report', finance: false },
            { id: 'campaigns', label: 'Ad Campaigns Report (Ad Budget vs Fee)', finance: false },
            { id: 'revenue', label: 'Invoice Revenue Report', finance: true },
            { id: 'expenses', label: 'Operating & Pass-Through Expenses', finance: true },
          ]
            .filter((r) => !r.finance || canViewFinance)
            .map((r) => (
              <div key={r.id} className="bg-white border border-[#E5E0D6] rounded-lg p-5 flex flex-col justify-between gap-4">
                <div>
                  <p className="font-display text-base font-bold text-[#0D1C33]">{r.label}</p>
                  <p className="text-xs text-[#667080] mt-1">Exported directly from live PostgreSQL records (CSV format, formula-injection protected).</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await downloadOpsCsv(r.id);
                      onToast('ok', `${r.label} downloaded.`);
                    } catch (err) {
                      onToast('err', err instanceof Error ? err.message : 'Export failed.');
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
