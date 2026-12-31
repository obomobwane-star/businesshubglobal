import { AlertCircle, BarChart3, Bot, MessageSquarePlus, RefreshCw, Send, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { authFetch } from '../../lib/firebase';

interface AiIntelligenceViewProps {
  onToast: (kind: 'ok' | 'err', text: string) => void;
  canViewBi: boolean;
  canUseAssistant: boolean;
}

export function AiIntelligenceView({ onToast, canViewBi, canUseAssistant }: AiIntelligenceViewProps) {
  const [subTab, setSubTab] = useState<'bi' | 'assistant'>(canViewBi ? 'bi' : 'assistant');
  const [providerStatus, setProviderStatus] = useState<any | null>(null);
  const [periodDays, setPeriodDays] = useState<number>(30);
  const [snapshot, setSnapshot] = useState<any | null>(null);
  const [analysis, setAnalysis] = useState<any | null>(null);
  const [focus, setFocus] = useState('');
  const [busy, setBusy] = useState(false);

  // Assistant state
  const [threads, setThreads] = useState<any[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<number | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [newThreadTitle, setNewThreadTitle] = useState('');

  const loadStatusAndBi = useCallback(async () => {
    try {
      const sRes = await authFetch('/api/ai/status');
      if (sRes.ok) setProviderStatus(await sRes.json());
      if (canViewBi) {
        const res = await authFetch(`/api/ai/intelligence/snapshot?periodDays=${periodDays}`);
        if (res.ok) setSnapshot(await res.json());
      }
    } catch {
      onToast('err', 'Failed to load AI Intelligence snapshot.');
    }
  }, [canViewBi, periodDays, onToast]);

  const loadThreads = useCallback(async () => {
    if (!canUseAssistant) return;
    try {
      const res = await authFetch('/api/ai/assistant/threads');
      if (!res.ok) return;
      const data = await res.json();
      const list = data.threads ?? [];
      setThreads(list);
      if (!activeThreadId && list.length > 0) {
        setActiveThreadId(list[0].id);
      }
    } catch {
      // handled silently on first load
    }
  }, [canUseAssistant, activeThreadId]);

  const loadMessages = useCallback(async (threadId: number) => {
    try {
      const res = await authFetch(`/api/ai/assistant/threads/${threadId}`);
      if (res.ok) {
        const data = await res.json();
        setMessages(data.messages ?? []);
      }
    } catch {
      onToast('err', 'Could not load conversation history.');
    }
  }, [onToast]);

  useEffect(() => {
    void loadStatusAndBi();
  }, [loadStatusAndBi]);

  useEffect(() => {
    void loadThreads();
  }, [loadThreads]);

  useEffect(() => {
    if (activeThreadId) void loadMessages(activeThreadId);
  }, [activeThreadId, loadMessages]);

  async function handleRunAnalysis(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authFetch('/api/ai/intelligence/analyze', {
        method: 'POST',
        body: JSON.stringify({ periodDays, focus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI analysis failed.');
      setSnapshot(data.snapshot);
      setAnalysis(data);
      onToast('ok', 'Executive BI analysis generated from verified database records.');
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'AI analysis failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateThread(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authFetch('/api/ai/assistant/threads', {
        method: 'POST',
        body: JSON.stringify({ title: newThreadTitle || 'Growth Strategy Consultation' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create thread.');
      setNewThreadTitle('');
      setThreads((prev) => [data.thread, ...prev]);
      setActiveThreadId(data.thread.id);
      setMessages([]);
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSendMessage(e: FormEvent) {
    e.preventDefault();
    if (!chatInput.trim()) return;
    setBusy(true);
    try {
      let tid = activeThreadId;
      if (!tid) {
        const tRes = await authFetch('/api/ai/assistant/threads', {
          method: 'POST',
          body: JSON.stringify({ title: chatInput.slice(0, 60) }),
        });
        const tData = await tRes.json();
        if (!tRes.ok) throw new Error(tData.error || 'Could not start thread.');
        tid = tData.thread.id;
        setActiveThreadId(tid);
        setThreads((prev) => [tData.thread, ...prev]);
      }
      const res = await authFetch(`/api/ai/assistant/threads/${tid}/message`, {
        method: 'POST',
        body: JSON.stringify({ message: chatInput }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Assistant request failed.');
      setChatInput('');
      setMessages((prev) => [...prev, data.userMessage, data.assistantMessage]);
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Assistant request failed.');
    } finally {
      setBusy(false);
    }
  }

  const kpis = snapshot?.verifiedKpis;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0D1C33]">AI Business Intelligence &amp; Growth Assistant</h2>
          <p className="text-xs text-[#667080] mt-0.5">
            Separates verified PostgreSQL records from AI-generated interpretations, forecasts, and missing external data.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canViewBi && (
            <button
              type="button"
              onClick={() => setSubTab('bi')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md cursor-pointer ${
                subTab === 'bi' ? 'bg-[#0D1C33] text-white' : 'bg-white border border-[#D4CDC0] text-[#364354]'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" /> BI Center
            </button>
          )}
          {canUseAssistant && (
            <button
              type="button"
              onClick={() => setSubTab('assistant')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md cursor-pointer ${
                subTab === 'assistant' ? 'bg-[#0D1C33] text-white' : 'bg-white border border-[#D4CDC0] text-[#364354]'
              }`}
            >
              <Bot className="w-3.5 h-3.5" /> Growth Assistant
            </button>
          )}
        </div>
      </div>

      {providerStatus && !providerStatus.configured && (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-4 flex items-start gap-3 text-sm text-amber-900">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">AI Provider Status: Credentials Required</p>
            <p className="text-xs mt-0.5 text-amber-800">{providerStatus.message}</p>
          </div>
        </div>
      )}

      {subTab === 'bi' && canViewBi && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E5E0D6] rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <label className="text-xs font-semibold text-[#435061]">Period:</label>
              <select
                value={periodDays}
                onChange={(e) => setPeriodDays(Number(e.target.value))}
                className="rounded-md border border-[#D4CDC0] px-3 py-1.5 text-xs bg-white"
              >
                <option value={7}>Last 7 Days</option>
                <option value={30}>Last 30 Days</option>
                <option value={90}>Last 90 Days</option>
                <option value={365}>Last 12 Months</option>
              </select>
              <button
                type="button"
                onClick={loadStatusAndBi}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md border border-[#D4CDC0] hover:bg-[#FAF9F6] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh DB
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Verified Data Source: PostgreSQL · {snapshot?.asOf ? new Date(snapshot.asOf).toLocaleString() : '—'}
            </p>
          </div>

          {kpis && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Total Clients', val: kpis.totalClients, note: `+${kpis.newClientsInPeriod} in ${periodDays}d` },
                { label: 'Active Projects', val: kpis.activeProjects, note: `${kpis.overdueProjects} overdue` },
                { label: 'Verified Revenue (Period)', val: `$${kpis.verifiedRevenuePeriodUsd.toLocaleString()}`, note: `Total: $${kpis.verifiedRevenueTotalUsd.toLocaleString()}` },
                { label: 'Outstanding Invoices', val: `$${kpis.outstandingBalanceUsd.toLocaleString()}`, note: `${kpis.activeContracts} active contracts` },
                { label: 'CRM Pipeline Value', val: `$${kpis.crmPipelineValueUsd.toLocaleString()}`, note: `${kpis.crmLeadsActive} active / ${kpis.crmLeadsWon} won` },
                { label: 'Client Ad Spend Managed', val: `$${kpis.clientAdSpendManagedUsd.toLocaleString()}`, note: 'Pass-through (not revenue)' },
                { label: 'Agency Ad Mgmt Fees', val: `$${kpis.agencyAdMgmtFeesUsd.toLocaleString()}`, note: `${kpis.campaignsActive} active campaigns` },
                { label: 'Connected Ad/Analytics', val: kpis.connectedExternalIntegrations, note: 'OAuth integrations live' },
              ].map((item) => (
                <div key={item.label} className="bg-white border border-[#E5E0D6] rounded-lg p-4">
                  <p className="text-[11px] font-semibold text-[#667080] uppercase tracking-wide">{item.label}</p>
                  <p className="font-display text-2xl font-bold text-[#0D1C33] tabular-nums mt-1.5">{item.val}</p>
                  <p className="text-[11px] text-[#667080] mt-1">{item.note}</p>
                </div>
              ))}
            </div>
          )}

          {snapshot?.missingDataNotes?.length > 0 && (
            <div className="bg-[#FAF9F6] border border-[#E5E0D6] rounded-lg p-5 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#435061]">Missing Data &amp; Telemetry Transparency</h3>
              <ul className="list-disc list-inside text-xs text-[#435061] space-y-1">
                {snapshot.missingDataNotes.map((n: string, i: number) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </div>
          )}

          <form onSubmit={handleRunAnalysis} className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#B89352]" />
              <h3 className="font-display text-base font-bold text-[#0D1C33]">Run Live AI Executive Analysis</h3>
            </div>
            <input
              value={focus}
              onChange={(e) => setFocus(e.target.value)}
              placeholder="Optional focus (e.g., cash flow risk, overdue delivery bottlenecks, retention opportunities)..."
              className="w-full rounded-md border border-[#D4CDC0] px-3.5 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              {busy ? 'Analyzing Verified Snapshot...' : 'Generate AI Interpretation'}
            </button>
          </form>

          {analysis?.analysis && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white border border-emerald-200 rounded-lg p-5 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Verified Database Facts</p>
                <ul className="list-disc list-inside text-sm text-[#364354] space-y-1">
                  {(analysis.analysis.verifiedFacts ?? []).map((f: string, idx: number) => (
                    <li key={idx}>{f}</li>
                  ))}
                </ul>
              </div>
              <div className="bg-white border border-blue-200 rounded-lg p-5 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#1E4E8C]">
                  AI Interpretation ({analysis.meta?.model})
                </p>
                <p className="text-sm text-[#364354] whitespace-pre-wrap">{analysis.analysis.aiInterpretation}</p>
              </div>
              <div className="bg-white border border-amber-200 rounded-lg p-5 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">Estimated Outlook (Non-Guaranteed)</p>
                <p className="text-sm text-[#364354] whitespace-pre-wrap">{analysis.analysis.estimatedOutlook}</p>
              </div>
              <div className="bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#0D1C33]">Recommended Actions (Human Review)</p>
                <ul className="list-disc list-inside text-sm text-[#364354] space-y-1">
                  {(analysis.analysis.recommendations ?? []).map((r: string, idx: number) => (
                    <li key={idx}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'assistant' && canUseAssistant && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
          <div className="bg-white border border-[#E5E0D6] rounded-lg p-4 space-y-3">
            <form onSubmit={handleCreateThread} className="space-y-2">
              <input
                value={newThreadTitle}
                onChange={(e) => setNewThreadTitle(e.target.value)}
                placeholder="New thread title..."
                className="w-full rounded-md border border-[#D4CDC0] px-3 py-1.5 text-xs"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-[#0D1C33] text-white cursor-pointer"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" /> New Thread
              </button>
            </form>
            <div className="divide-y divide-[#EFECE6] max-h-[420px] overflow-y-auto">
              {threads.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveThreadId(t.id)}
                  className={`w-full text-left py-2.5 px-2 text-xs rounded cursor-pointer ${
                    activeThreadId === t.id ? 'bg-[#F2EFE9] font-semibold text-[#0D1C33]' : 'text-[#435061] hover:bg-[#FAF9F6]'
                  }`}
                >
                  <p className="truncate">{t.title}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">{new Date(t.updatedAt).toLocaleDateString()}</p>
                </button>
              ))}
              {threads.length === 0 && <p className="text-xs text-slate-400 py-4">No threads yet.</p>}
            </div>
          </div>

          <div className="lg:col-span-3 bg-white border border-[#E5E0D6] rounded-lg flex flex-col min-h-[480px]">
            <div className="px-5 py-3 border-b border-[#E5E0D6] flex items-center justify-between">
              <p className="font-display text-sm font-bold text-[#0D1C33]">Permission-Scoped Growth AI Assistant</p>
              <span className="text-[11px] text-[#667080]">AI outputs require human review</span>
            </div>
            <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[420px]">
              {messages.length === 0 ? (
                <p className="text-sm text-slate-400">
                  Ask strategy, client growth, campaign optimization, or operational bottleneck questions. Responses are grounded in your role permissions.
                </p>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-lg p-3.5 text-sm max-w-[85%] ${
                      m.role === 'user'
                        ? 'ml-auto bg-[#0D1C33] text-white'
                        : 'bg-[#FAF9F6] border border-[#E5E0D6] text-[#1E2B3D]'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{m.body}</p>
                    {m.isAiGenerated && (
                      <p className="text-[10px] text-slate-400 mt-2">
                        AI-Generated · {m.model || 'gemini'} · Verify facts before client delivery
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleSendMessage} className="p-4 border-t border-[#E5E0D6] flex gap-2">
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask the Business Growth AI Assistant..."
                className="flex-1 rounded-md border border-[#D4CDC0] px-3.5 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-md bg-[#1E4E8C] text-white hover:bg-[#0D1C33] cursor-pointer disabled:opacity-50"
              >
                <Send className="w-4 h-4" /> Send
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
