import { ArrowUpRight, CheckCircle2, FileText, Sparkles, UserPlus } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { StatusText } from '../../components/StatusText';
import { authFetch } from '../../lib/firebase';

interface AiLeadsProposalsViewProps {
  onToast: (kind: 'ok' | 'err', text: string) => void;
  canManageLeads: boolean;
  canManageProposals: boolean;
}

export function AiLeadsProposalsView({
  onToast,
  canManageLeads,
  canManageProposals,
}: AiLeadsProposalsViewProps) {
  const [subTab, setSubTab] = useState<'leads' | 'proposals'>(canManageLeads ? 'leads' : 'proposals');
  const [clients, setClients] = useState<any[]>([]);
  const [opps, setOpps] = useState<any[]>([]);
  const [proposals, setProposals] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);

  // Opportunity form
  const [bizName, setBizName] = useState('');
  const [bizUrl, setBizUrl] = useState('');
  const [industry, setIndustry] = useState('');
  const [region, setRegion] = useState('');
  const [needs, setNeeds] = useState('');
  const [promoteDraft, setPromoteDraft] = useState<Record<number, { name: string; email: string }>>({});

  // Proposal form
  const [pClientId, setPClientId] = useState('');
  const [pTitle, setPTitle] = useState('');
  const [pType, setPType] = useState('website_development');
  const [pSubtotal, setPSubtotal] = useState('0');
  const [pBrief, setPBrief] = useState('');

  const loadData = useCallback(async () => {
    try {
      const cRes = await authFetch('/api/ops/clients-list');
      if (cRes.ok) setClients((await cRes.json()).clients ?? []);
      if (canManageLeads) {
        const res = await authFetch('/api/ai/opportunities');
        if (res.ok) setOpps((await res.json()).opportunities ?? []);
      }
      if (canManageProposals) {
        const res = await authFetch('/api/ai/proposals');
        if (res.ok) setProposals((await res.json()).proposals ?? []);
      }
    } catch {
      onToast('err', 'Failed to load leads/proposals data.');
    }
  }, [canManageLeads, canManageProposals, onToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleAnalyzeOpp(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authFetch('/api/ai/opportunities/analyze', {
        method: 'POST',
        body: JSON.stringify({
          businessName: bizName,
          websiteUrl: bizUrl,
          industry,
          marketRegion: region,
          observedNeeds: needs,
          sourceType: 'manual_research',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Analysis failed.');
      setBizName('');
      setBizUrl('');
      setNeeds('');
      onToast('ok', `Prospect scored ${data.opportunity.opportunityScore}/100.`);
      await loadData();
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handlePromoteCrm(oppId: number) {
    const draft = promoteDraft[oppId];
    if (!draft?.email?.includes('@')) {
      onToast('err', 'Enter a verified contact email to promote to CRM.');
      return;
    }
    setBusy(true);
    try {
      const res = await authFetch(`/api/ai/opportunities/${oppId}/promote-crm`, {
        method: 'POST',
        body: JSON.stringify({ contactName: draft.name, contactEmail: draft.email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Promotion failed.');
      onToast('ok', `Promoted to Phase 3 CRM (${data.crmLead.leadRef}).`);
      await loadData();
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateProposal(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authFetch('/api/ai/proposals/generate', {
        method: 'POST',
        body: JSON.stringify({
          clientId: pClientId ? Number(pClientId) : undefined,
          title: pTitle,
          proposalType: pType,
          estimatedSubtotal: Number(pSubtotal || 0),
          clientBrief: pBrief,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Proposal draft failed.');
      setPTitle('');
      setPBrief('');
      onToast('ok', `Draft proposal ${data.proposal.proposalRef} created (approval required before quoting).`);
      await loadData();
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0D1C33]">AI Opportunity Finder &amp; Proposal Generator</h2>
          <p className="text-xs text-[#667080] mt-0.5">
            Ethical B2B research (zero scraping/spam) and catalog-grounded proposal drafts requiring human approval before quoting.
          </p>
        </div>
        <div className="flex gap-2">
          {canManageLeads && (
            <button
              type="button"
              onClick={() => setSubTab('leads')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md cursor-pointer ${
                subTab === 'leads' ? 'bg-[#0D1C33] text-white' : 'bg-white border border-[#D4CDC0] text-[#364354]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" /> Opportunity Finder ({opps.length})
            </button>
          )}
          {canManageProposals && (
            <button
              type="button"
              onClick={() => setSubTab('proposals')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md cursor-pointer ${
                subTab === 'proposals' ? 'bg-[#0D1C33] text-white' : 'bg-white border border-[#D4CDC0] text-[#364354]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" /> Proposal Drafts ({proposals.length})
            </button>
          )}
        </div>
      </div>

      {subTab === 'leads' && canManageLeads && (
        <div className="space-y-6">
          <form onSubmit={handleAnalyzeOpp} className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-[#0D1C33]">Qualify Researched Business Prospect</h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input value={bizName} onChange={(e) => setBizName(e.target.value)} placeholder="Business name *" className="rounded-md border border-[#D4CDC0] px-3 py-2 text-sm" required />
              <input value={bizUrl} onChange={(e) => setBizUrl(e.target.value)} placeholder="Website URL" className="rounded-md border border-[#D4CDC0] px-3 py-2 text-sm" />
              <input value={industry} onChange={(e) => setIndustry(e.target.value)} placeholder="Industry" className="rounded-md border border-[#D4CDC0] px-3 py-2 text-sm" />
              <input value={region} onChange={(e) => setRegion(e.target.value)} placeholder="Market / Region" className="rounded-md border border-[#D4CDC0] px-3 py-2 text-sm" />
            </div>
            <textarea rows={2} value={needs} onChange={(e) => setNeeds(e.target.value)} placeholder="Observed public digital needs or inquiry context..." className="w-full rounded-md border border-[#D4CDC0] px-3 py-2 text-sm" />
            <button type="submit" disabled={busy} className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-md bg-[#0D1C33] text-white cursor-pointer disabled:opacity-50">
              <Sparkles className="w-4 h-4" /> Score Opportunity
            </button>
          </form>

          <div className="space-y-3">
            {opps.map((o) => (
              <div key={o.id} className="bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-3 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <div>
                    <p className="font-mono text-[11px] text-[#667080]">{o.oppLeadRef} · {o.industry || 'General'} · {o.marketRegion || 'Global'}</p>
                    <h3 className="font-display text-base font-bold text-[#0D1C33]">{o.businessName}</h3>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-xl font-bold text-[#1E4E8C] tabular-nums">{o.opportunityScore}/100</p>
                    <StatusText status={o.status} />
                  </div>
                </div>
                <p className="text-xs text-[#364354]">{o.researchSummary}</p>
                {o.suggestedServices?.length > 0 && (
                  <p className="text-xs text-[#435061]"><strong>Matched Divisions:</strong> {o.suggestedServices.join(', ')}</p>
                )}
                {o.status !== 'promoted_to_crm' && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    <input
                      placeholder="Contact name"
                      value={promoteDraft[o.id]?.name || ''}
                      onChange={(e) => setPromoteDraft((p) => ({ ...p, [o.id]: { name: e.target.value, email: p[o.id]?.email || '' } }))}
                      className="rounded border border-[#D4CDC0] px-2.5 py-1.5 text-xs"
                    />
                    <input
                      placeholder="Verified email *"
                      value={promoteDraft[o.id]?.email || ''}
                      onChange={(e) => setPromoteDraft((p) => ({ ...p, [o.id]: { name: p[o.id]?.name || '', email: e.target.value } }))}
                      className="rounded border border-[#D4CDC0] px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handlePromoteCrm(o.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded bg-[#0D1C33] text-white cursor-pointer"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" /> Promote to CRM
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'proposals' && canManageProposals && (
        <div className="space-y-6">
          <form onSubmit={handleGenerateProposal} className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-[#0D1C33]">Generate Catalog-Grounded Proposal Draft</h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <select value={pClientId} onChange={(e) => setPClientId(e.target.value)} className="rounded-md border border-[#D4CDC0] px-3 py-2 text-xs bg-white">
                <option value="">Assign Client (required to quote)</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.companyName || c.fullName || c.email}</option>
                ))}
              </select>
              <select value={pType} onChange={(e) => setPType(e.target.value)} className="rounded-md border border-[#D4CDC0] px-3 py-2 text-xs bg-white">
                <option value="website_development">Website Development</option>
                <option value="marketing_plan">Marketing Plan</option>
                <option value="branding">Branding</option>
                <option value="social_management">Social Management</option>
                <option value="ad_management">Ad Management</option>
                <option value="ai_automation">AI Automation</option>
                <option value="annual_support">Annual Support</option>
                <option value="custom">Custom Scope</option>
              </select>
              <input value={pTitle} onChange={(e) => setPTitle(e.target.value)} placeholder="Proposal title *" className="rounded-md border border-[#D4CDC0] px-3 py-2 text-sm" required />
              <input type="number" step="0.01" value={pSubtotal} onChange={(e) => setPSubtotal(e.target.value)} placeholder="Est. Subtotal (USD)" className="rounded-md border border-[#D4CDC0] px-3 py-2 text-sm" />
            </div>
            <textarea rows={3} value={pBrief} onChange={(e) => setPBrief(e.target.value)} placeholder="Client requirements, deliverables, timeline constraints (min 15 chars) *" className="w-full rounded-md border border-[#D4CDC0] px-3 py-2 text-sm" required />
            <button type="submit" disabled={busy} className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-md bg-[#0D1C33] text-white cursor-pointer disabled:opacity-50">
              <Sparkles className="w-4 h-4" /> Draft Proposal
            </button>
          </form>

          <div className="space-y-4">
            {proposals.map((p) => (
              <div key={p.id} className="bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-3">
                <div className="flex flex-wrap justify-between gap-2">
                  <div>
                    <p className="font-mono text-[11px] text-[#667080]">{p.proposalRef} · {p.currency} {p.estimatedSubtotal}</p>
                    <h3 className="font-display text-base font-bold text-[#0D1C33]">{p.title}</h3>
                    <p className="text-[11px] text-amber-700">{p.pricingNote}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusText status={p.status} />
                    {p.status !== 'approved' && p.status !== 'converted_to_quote' && (
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await authFetch(`/api/ai/proposals/${p.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: 'approved' }),
                          });
                          if (res.ok) {
                            onToast('ok', 'Proposal approved. You may now convert it to a Draft Quotation.');
                            await loadData();
                          }
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold rounded bg-emerald-700 text-white cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                    )}
                    {p.status === 'approved' && (
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await authFetch(`/api/ai/proposals/${p.id}/create-quotation`, {
                            method: 'POST',
                            body: JSON.stringify({ clientId: p.clientId }),
                          });
                          const data = await res.json();
                          if (!res.ok) {
                            onToast('err', data.error || 'Could not convert.');
                            return;
                          }
                          onToast('ok', `Converted into Draft Quotation ${data.quotation.quoteNumber}.`);
                          await loadData();
                        }}
                        className="px-3 py-1 text-xs font-semibold rounded bg-[#1E4E8C] text-white cursor-pointer"
                      >
                        Convert to Draft Quotation
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-xs text-[#364354] whitespace-pre-wrap bg-[#FAF9F6] border border-slate-100 rounded p-3 max-h-60 overflow-y-auto">
                  {p.draftBody}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
