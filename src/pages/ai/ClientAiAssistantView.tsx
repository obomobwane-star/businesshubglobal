import { Bot, LifeBuoy, Send, ShieldCheck, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { authFetch } from '../../lib/firebase';

interface ClientAiAssistantViewProps {
  onToast: (kind: 'ok' | 'err', text: string) => void;
}

export function ClientAiAssistantView({ onToast }: ClientAiAssistantViewProps) {
  const [enabled, setEnabled] = useState(true);
  const [messages, setMessages] = useState<any[]>([]);
  const [approvedReports, setApprovedReports] = useState<any[]>([]);
  const [sharedRecs, setSharedRecs] = useState<any[]>([]);
  const [input, setInput] = useState('');
  const [ticketDesc, setTicketDesc] = useState('');
  const [showEscalate, setShowEscalate] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [hRes, rRes, recRes] = await Promise.all([
        authFetch('/api/ai/client-assistant/history'),
        authFetch('/api/portal/ai-reports'),
        authFetch('/api/portal/ai-recommendations'),
      ]);
      if (hRes.ok) {
        const hData = await hRes.json();
        setEnabled(hData.enabled !== false);
        setMessages(hData.messages ?? []);
      }
      if (rRes.ok) setApprovedReports((await rRes.json()).reports ?? []);
      if (recRes.ok) setSharedRecs((await recRes.json()).recommendations ?? []);
    } catch {
      onToast('err', 'Failed to load AI Assistant.');
    }
  }, [onToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleAsk(e: FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;
    setBusy(true);
    try {
      const res = await authFetch('/api/ai/client-assistant/ask', {
        method: 'POST',
        body: JSON.stringify({ message: input }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Assistant unavailable.');
      setInput('');
      setMessages((prev) => [...prev, data.userMessage, data.assistantMessage]);
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Assistant unavailable.');
    } finally {
      setBusy(false);
    }
  }

  async function handleEscalate(e: FormEvent) {
    e.preventDefault();
    if (ticketDesc.trim().length < 10) return;
    setBusy(true);
    try {
      const res = await authFetch('/api/ai/client-assistant/create-ticket', {
        method: 'POST',
        body: JSON.stringify({
          subject: 'Assistance requested via AI Growth Assistant',
          description: ticketDesc,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create ticket.');
      setTicketDesc('');
      setShowEscalate(false);
      onToast('ok', `Support ticket ${data.ticket.ticketRef} created. Our team will follow up.`);
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-md border border-[#E5E0D6] bg-[#FAF9F6] p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#364354]">
        <span className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#1E4E8C] shrink-0" />
          <strong>Private Client Scope:</strong> This AI assistant only accesses your own BusinessHub account records, approved reports, and public service catalog. Responses are AI-generated and do not represent binding pricing or legal commitments.
        </span>
        <button
          type="button"
          onClick={() => setShowEscalate((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold rounded-md border border-[#D4CDC0] bg-white text-[#0D1C33] cursor-pointer"
        >
          <LifeBuoy className="w-3.5 h-3.5" /> Escalate to Support Ticket
        </button>
      </div>

      {showEscalate && (
        <form onSubmit={handleEscalate} className="bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-3">
          <p className="text-sm font-bold text-[#0D1C33]">Send this request to a human specialist</p>
          <textarea
            rows={2}
            value={ticketDesc}
            onChange={(e) => setTicketDesc(e.target.value)}
            placeholder="Describe how our team can help..."
            className="w-full rounded-md border border-[#D4CDC0] px-3 py-2 text-sm"
            required
          />
          <button type="submit" disabled={busy} className="px-4 py-2 text-xs font-semibold rounded-md bg-[#0D1C33] text-white cursor-pointer">
            Create Support Ticket
          </button>
        </form>
      )}

      <div className="bg-white border border-[#E5E0D6] rounded-lg flex flex-col min-h-[380px]">
        <div className="px-5 py-3 border-b border-[#E5E0D6] flex items-center gap-2">
          <Bot className="w-4 h-4 text-[#B89352]" />
          <h2 className="font-display text-sm font-bold text-[#0D1C33]">BusinessHub Client AI Assistant</h2>
        </div>
        <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[360px]">
          {!enabled ? (
            <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded p-3">
              The Client AI Assistant is currently paused by an administrator. Please use Support Tickets or Messages.
            </p>
          ) : messages.length === 0 ? (
            <p className="text-sm text-[#667080]">
              Ask about your active projects, invoice balances, quotations, or explore which BusinessHub Global services match your goals.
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
                  <p className="text-[10px] text-slate-400 mt-1.5">AI-Generated · Confirm official terms with your account manager</p>
                )}
              </div>
            ))
          )}
        </div>
        <form onSubmit={handleAsk} className="p-4 border-t border-[#E5E0D6] flex gap-2">
          <input
            disabled={!enabled || busy}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your projects, invoices, or recommended services..."
            className="flex-1 rounded-md border border-[#D4CDC0] px-3.5 py-2 text-sm disabled:bg-[#F2EFE9]"
          />
          <button
            type="submit"
            disabled={!enabled || busy}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-md bg-[#1E4E8C] text-white cursor-pointer disabled:opacity-50"
          >
            <Send className="w-4 h-4" /> Send
          </button>
        </form>
      </div>

      {/* Approved Business Analysis Reports */}
      <div className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
        <h3 className="font-display text-base font-bold text-[#0D1C33] flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#B89352]" /> Approved Business Analysis Reports
        </h3>
        {approvedReports.length === 0 ? (
          <p className="text-xs text-[#667080]">No business analysis reports have been approved and shared with your account yet.</p>
        ) : (
          approvedReports.map((rep) => (
            <div key={rep.id} className="border border-[#E5E0D6] rounded-md p-4 space-y-3 text-sm">
              <div>
                <p className="font-mono text-[11px] text-[#667080]">
                  {rep.analysisRef} · Approved {rep.approvedAt ? new Date(rep.approvedAt).toLocaleDateString() : ''}
                </p>
                {rep.businessSummary && (
                  <p className="text-xs text-[#364354] mt-1">{rep.businessSummary}</p>
                )}
              </div>
              {rep.reportContent && Object.keys(rep.reportContent).length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                  {Object.entries(rep.reportContent).map(([key, value]) => {
                    if (!value || (Array.isArray(value) && value.length === 0)) return null;
                    return (
                      <div key={key} className="bg-[#FAF9F6] border border-slate-100 rounded p-3">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-[#667080] mb-1">
                          {key.replace(/([A-Z])/g, ' $1')}
                        </p>
                        {Array.isArray(value) ? (
                          <ul className="list-disc list-inside text-xs text-[#364354] space-y-0.5">
                            {value.map((v, i) => <li key={i}>{String(v)}</li>)}
                          </ul>
                        ) : (
                          <p className="text-xs text-[#364354] whitespace-pre-wrap">{String(value)}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Shared Service Recommendations */}
      <div className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
        <h3 className="font-display text-base font-bold text-[#0D1C33]">Recommended Services for Your Growth</h3>
        {sharedRecs.length === 0 ? (
          <p className="text-xs text-[#667080]">No service recommendations have been shared yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sharedRecs.map((r) => (
              <div key={r.id} className="border border-[#E5E0D6] rounded-md p-4 space-y-1.5 text-xs">
                <p className="font-mono text-[10px] text-slate-400">{r.recRef} · {r.divisionName}</p>
                <p className="font-bold text-sm text-[#0D1C33]">{r.serviceName}</p>
                <p className="text-[#435061]">{r.rationale}</p>
                <p className="text-[#667080] pt-1">{r.estimatedCostNote}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
