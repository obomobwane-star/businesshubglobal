import { Plus } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { StatusText } from '../../components/StatusText';
import { authFetch } from '../../lib/firebase';

interface Props {
  onToast: (kind: 'ok' | 'err', msg: string) => void;
  defaultTab?: 'support' | 'knowledge';
  canManageSupport: boolean;
  canManageKnowledge: boolean;
}

export function SupportKnowledgeView({ onToast, defaultTab = 'support', canManageSupport, canManageKnowledge }: Props) {
  const [subTab, setSubTab] = useState<'support' | 'knowledge'>(defaultTab);
  const [tickets, setTickets] = useState<any[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<any | null>(null);
  const [ticketMsgs, setTicketMsgs] = useState<any[]>([]);
  const [replyText, setReplyText] = useState('');
  const [isInternal, setIsInternal] = useState(false);

  const [docs, setDocs] = useState<any[]>([]);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState('sop');
  const [docScope, setDocScope] = useState('all_staff');
  const [docVersion, setDocVersion] = useState('1.0');
  const [docContent, setDocContent] = useState('');
  const [docSearch, setDocSearch] = useState('');

  const inputCls = 'w-full rounded-md border border-[#D4CDC0] bg-white px-3 py-2 text-sm focus:border-[#1E4E8C] focus:outline-none';

  const loadTickets = useCallback(async () => {
    const r = await authFetch('/api/ops/support/tickets');
    if (r.ok) setTickets((await r.json()).tickets ?? []);
  }, []);

  const loadDocs = useCallback(async () => {
    const r = await authFetch('/api/ops/knowledge');
    if (r.ok) setDocs((await r.json()).documents ?? []);
  }, []);

  useEffect(() => {
    if (subTab === 'support') void loadTickets();
    else void loadDocs();
  }, [subTab, loadTickets, loadDocs]);

  async function openTicket(t: any) {
    setSelectedTicket(t);
    const r = await authFetch(`/api/ops/support/tickets/${t.id}/messages`);
    if (r.ok) setTicketMsgs((await r.json()).messages ?? []);
  }

  async function handleSaveDoc(e: FormEvent) {
    e.preventDefault();
    const res = await authFetch('/api/ops/knowledge', {
      method: 'POST',
      body: JSON.stringify({
        title: docTitle,
        category: docCategory,
        accessScope: docScope,
        version: docVersion,
        content: docContent,
      }),
    });
    const j = await res.json();
    if (!res.ok) {
      onToast('err', j.error || 'Could not save document.');
      return;
    }
    setDocTitle('');
    setDocContent('');
    onToast('ok', `Document ${j.document.docRef} added to Knowledge Base.`);
    await loadDocs();
  }

  const visibleDocs = docs.filter((d) =>
    docSearch ? `${d.title} ${d.category} ${d.content}`.toLowerCase().includes(docSearch.toLowerCase()) : true
  );

  return (
    <div className="space-y-6">
      <div className="flex gap-2 border-b border-[#E5E0D6] pb-3">
        <button type="button" onClick={() => setSubTab('support')} className={`px-4 py-2 text-xs font-semibold rounded-md cursor-pointer ${subTab === 'support' ? 'bg-[#0D1C33] text-white' : 'bg-white border border-[#E5E0D6]'}`}>
          Support Tickets ({tickets.length})
        </button>
        <button type="button" onClick={() => setSubTab('knowledge')} className={`px-4 py-2 text-xs font-semibold rounded-md cursor-pointer ${subTab === 'knowledge' ? 'bg-[#0D1C33] text-white' : 'bg-white border border-[#E5E0D6]'}`}>
          Knowledge Base &amp; SOPs ({docs.length})
        </button>
      </div>

      {subTab === 'support' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6]">
            {tickets.length === 0 ? (
              <p className="p-6 text-sm text-[#667080]">No client support tickets open.</p>
            ) : tickets.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => void openTicket(t)}
                className={`w-full text-left p-4 hover:bg-[#FAF9F6] cursor-pointer ${selectedTicket?.id === t.id ? 'bg-[#FAF9F6]' : ''}`}
              >
                <div className="flex justify-between gap-2">
                  <span className="font-mono text-xs text-[#667080]">{t.ticketRef} · {t.priority}</span>
                  <StatusText status={t.status} />
                </div>
                <p className="font-semibold text-sm text-[#0D1C33] mt-1">{t.subject}</p>
                <p className="text-xs text-[#667080]">{t.clientName || t.clientEmail}</p>
              </button>
            ))}
          </div>

          <div className="lg:col-span-7 bg-white border border-[#E5E0D6] rounded-lg p-5">
            {!selectedTicket ? (
              <p className="text-sm text-[#667080]">Select a support ticket to respond, escalate, or add internal notes.</p>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap justify-between items-start gap-3 border-b border-[#E5E0D6] pb-3">
                  <div>
                    <p className="font-mono text-xs text-[#667080]">{selectedTicket.ticketRef}</p>
                    <h4 className="font-display text-base font-bold text-[#0D1C33]">{selectedTicket.subject}</h4>
                    <p className="text-xs text-[#435061] mt-1">{selectedTicket.description}</p>
                  </div>
                  {canManageSupport && (
                    <select
                      value={selectedTicket.status}
                      onChange={async (e) => {
                        const res = await authFetch(`/api/ops/support/tickets/${selectedTicket.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ status: e.target.value }),
                        });
                        if (res.ok) {
                          setSelectedTicket({ ...selectedTicket, status: e.target.value });
                          await loadTickets();
                        }
                      }}
                      className="rounded border border-[#D4CDC0] px-2 py-1 text-xs"
                    >
                      {['open', 'assigned', 'in_progress', 'awaiting_client', 'escalated', 'resolved', 'closed'].map((s) => (
                        <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {ticketMsgs.map((m) => (
                    <div key={m.id} className={`p-3 rounded text-xs ${m.isInternalNote ? 'bg-amber-50 border border-amber-200' : 'bg-[#FAF9F6]'}`}>
                      <p className="font-semibold text-[#0D1C33]">
                        {m.senderName || m.senderEmail} {m.isInternalNote ? '· Internal Note (Hidden from Client)' : ''}
                      </p>
                      <p className="text-[#364354] mt-1 whitespace-pre-wrap">{m.body}</p>
                    </div>
                  ))}
                </div>

                {canManageSupport && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!replyText.trim()) return;
                      await authFetch(`/api/ops/support/tickets/${selectedTicket.id}/messages`, {
                        method: 'POST',
                        body: JSON.stringify({ body: replyText, isInternalNote: isInternal }),
                      });
                      setReplyText('');
                      await openTicket(selectedTicket);
                    }}
                    className="space-y-2"
                  >
                    <textarea rows={2} value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="Type reply or internal team note..." className={inputCls} />
                    <div className="flex flex-wrap justify-between items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 text-xs text-[#435061] cursor-pointer">
                        <input type="checkbox" checked={isInternal} onChange={(e) => setIsInternal(e.target.checked)} />
                        Internal note (hidden from client)
                      </label>
                      <button type="submit" className="px-4 py-1.5 text-xs font-semibold rounded-md bg-[#0D1C33] text-white cursor-pointer">Send</button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'knowledge' && (
        <div className="space-y-6">
          {canManageKnowledge && (
            <form onSubmit={handleSaveDoc} className="bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-3">
              <h3 className="font-display text-base font-bold text-[#0D1C33]">Publish SOP / Policy / Template</h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input value={docTitle} onChange={(e) => setDocTitle(e.target.value)} placeholder="Document title *" className={`${inputCls} sm:col-span-2`} required />
                <select value={docCategory} onChange={(e) => setDocCategory(e.target.value)} className={inputCls}>
                  {['sop', 'policy', 'contract_template', 'proposal_template', 'invoice_template', 'branding_guide', 'staff_guide', 'onboarding', 'checklist', 'technical_doc'].map((c) => (
                    <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>
                  ))}
                </select>
                <select value={docScope} onChange={(e) => setDocScope(e.target.value)} className={inputCls}>
                  <option value="all_staff">All Staff</option>
                  <option value="managers_only">Managers Only</option>
                  <option value="finance_and_admins">Finance &amp; Admins</option>
                  <option value="admins_only">Admins Only</option>
                </select>
              </div>
              <textarea rows={3} value={docContent} onChange={(e) => setDocContent(e.target.value)} placeholder="Document content, SOP steps, or policy guidance..." className={inputCls} />
              <div className="flex items-center gap-3">
                <input value={docVersion} onChange={(e) => setDocVersion(e.target.value)} placeholder="Version" className="w-24 rounded border border-[#D4CDC0] px-2 py-1.5 text-xs" />
                <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#0D1C33] text-white cursor-pointer">
                  <Plus className="w-3.5 h-3.5" />
                  Save Document
                </button>
              </div>
            </form>
          )}

          <input type="search" value={docSearch} onChange={(e) => setDocSearch(e.target.value)} placeholder="Search knowledge base..." className={`${inputCls} max-w-sm`} />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleDocs.length === 0 ? (
              <p className="text-sm text-[#667080]">No internal documents published yet.</p>
            ) : visibleDocs.map((d) => (
              <div key={d.id} className="bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-2">
                <div className="flex justify-between text-xs text-[#667080]">
                  <span className="font-mono">{d.docRef} · v{d.version}</span>
                  <span>{d.accessScope.replace(/_/g, ' ')}</span>
                </div>
                <h4 className="font-display text-base font-bold text-[#0D1C33]">{d.title}</h4>
                <p className="text-xs text-[#435061] whitespace-pre-wrap line-clamp-4">{d.content || '—'}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
