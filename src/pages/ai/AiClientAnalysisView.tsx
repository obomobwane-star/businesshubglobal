import { CheckCircle2, Eye, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { StatusText } from '../../components/StatusText';
import { authFetch } from '../../lib/firebase';

interface AiClientAnalysisViewProps {
  onToast: (kind: 'ok' | 'err', text: string) => void;
  canApprove: boolean;
}

export function AiClientAnalysisView({ onToast, canApprove }: AiClientAnalysisViewProps) {
  const [subTab, setSubTab] = useState<'analyses' | 'recommendations'>('analyses');
  const [clients, setClients] = useState<any[]>([]);
  const [analyses, setAnalyses] = useState<any[]>([]);
  const [recs, setRecs] = useState<any[]>([]);
  const [selected, setSelected] = useState<any | null>(null);
  const [editNotes, setEditNotes] = useState('');
  const [busy, setBusy] = useState(false);

  // Forms
  const [clientId, setClientId] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [recGoals, setRecGoals] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [cRes, aRes, rRes] = await Promise.all([
        authFetch('/api/ops/clients-list'),
        authFetch('/api/ai/client-analyses'),
        authFetch('/api/ai/recommendations'),
      ]);
      if (cRes.ok) setClients((await cRes.json()).clients ?? []);
      if (aRes.ok) setAnalyses((await aRes.json()).analyses ?? []);
      if (rRes.ok) setRecs((await rRes.json()).recommendations ?? []);
    } catch {
      onToast('err', 'Failed to load client analyses.');
    }
  }, [onToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleGenerateAnalysis(e: FormEvent) {
    e.preventDefault();
    if (!clientId) return;
    setBusy(true);
    try {
      const res = await authFetch('/api/ai/client-analyses', {
        method: 'POST',
        body: JSON.stringify({ clientId: Number(clientId), websiteUrl, notes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Analysis generation failed.');
      setWebsiteUrl('');
      setNotes('');
      onToast('ok', 'Draft analysis created. Review and approve before sharing with the client.');
      await loadData();
      setSelected(data.analysis);
      setEditNotes(data.analysis.staffNotes || '');
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateRecs(e: FormEvent) {
    e.preventDefault();
    if (!clientId) return;
    setBusy(true);
    try {
      const res = await authFetch('/api/ai/recommendations/generate', {
        method: 'POST',
        body: JSON.stringify({ clientId: Number(clientId), goals: recGoals }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Recommendation generation failed.');
      setRecGoals('');
      onToast('ok', `${data.recommendations?.length ?? 0} draft service recommendations generated (not shared yet).`);
      await loadData();
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleApproveAnalysis(id: number) {
    setBusy(true);
    try {
      const res = await authFetch(`/api/ai/client-analyses/${id}/approve`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Approval failed.');
      onToast('ok', 'Report approved and now visible inside the client portal.');
      await loadData();
      setSelected(data.analysis);
    } catch (err) {
      onToast('err', err instanceof Error ? err.message : 'Approval failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0D1C33]">Client Business Analysis &amp; Service Recommendations</h2>
          <p className="text-xs text-[#667080] mt-0.5">
            Drafts stay strictly internal until staff review and explicitly approve them for client visibility.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setSubTab('analyses')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md cursor-pointer ${
              subTab === 'analyses' ? 'bg-[#0D1C33] text-white' : 'bg-white border border-[#D4CDC0] text-[#364354]'
            }`}
          >
            Business Analyses ({analyses.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('recommendations')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md cursor-pointer ${
              subTab === 'recommendations' ? 'bg-[#0D1C33] text-white' : 'bg-white border border-[#D4CDC0] text-[#364354]'
            }`}
          >
            Service Recommendations ({recs.length})
          </button>
        </div>
      </div>

      {subTab === 'analyses' && (
        <div className="space-y-6">
          <form onSubmit={handleGenerateAnalysis} className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-[#0D1C33]">Generate Client Analysis Draft</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <select
                required
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="rounded-md border border-[#D4CDC0] px-3.5 py-2 text-sm bg-white"
              >
                <option value="">Select Client...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.companyName || c.fullName || c.email}</option>
                ))}
              </select>
              <input
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="Website URL (optional override)"
                className="rounded-md border border-[#D4CDC0] px-3.5 py-2 text-sm"
              />
            </div>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Staff observations, competitor notes, or client goals..."
              className="w-full rounded-md border border-[#D4CDC0] px-3.5 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" /> {busy ? 'Generating Draft...' : 'Generate Draft Report'}
            </button>
          </form>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6]">
              {analyses.length === 0 ? (
                <p className="p-5 text-sm text-[#667080]">No client analyses generated yet.</p>
              ) : (
                analyses.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setSelected(a);
                      setEditNotes(a.staffNotes || '');
                    }}
                    className={`w-full text-left p-4 hover:bg-[#FAF9F6] cursor-pointer ${
                      selected?.id === a.id ? 'bg-[#FAF9F6]' : ''
                    }`}
                  >
                    <p className="font-mono text-[11px] text-[#667080]">{a.analysisRef}</p>
                    <p className="font-semibold text-sm text-[#0D1C33] truncate">{a.companyName || a.clientName || a.clientEmail}</p>
                    <div className="mt-1"><StatusText status={a.status} /></div>
                  </button>
                ))
              )}
            </div>

            <div className="lg:col-span-2 bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
              {!selected ? (
                <div className="text-sm text-slate-400 flex items-center gap-2 py-8 justify-center">
                  <Eye className="w-4 h-4" /> Select a report draft to inspect, edit notes, or approve for client view.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <p className="font-mono text-xs text-[#667080]">{selected.analysisRef}</p>
                      <h3 className="font-display text-lg font-bold text-[#0D1C33]">
                        {selected.companyName || selected.clientName || selected.clientEmail || `Client #${selected.clientId}`}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusText status={selected.status} />
                      {canApprove && selected.status !== 'approved_for_client' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleApproveAnalysis(selected.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md bg-emerald-700 text-white cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Approve for Client Portal
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3 text-sm text-[#364354] max-h-[380px] overflow-y-auto pr-1">
                    {Object.entries(selected.reportContent || {}).map(([key, value]) => (
                      <div key={key} className="border-b border-slate-100 pb-2">
                        <p className="text-[11px] font-bold uppercase tracking-wide text-[#667080] mb-1">
                          {key.replace(/([A-Z])/g, ' $1')}
                        </p>
                        {Array.isArray(value) ? (
                          <ul className="list-disc list-inside text-xs space-y-0.5">
                            {value.map((v, i) => <li key={i}>{String(v)}</li>)}
                          </ul>
                        ) : (
                          <p className="text-xs whitespace-pre-wrap">{String(value)}</p>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <label className="text-xs font-semibold text-[#435061]">Internal Staff Notes (Never shown to client)</label>
                    <textarea
                      rows={2}
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      className="w-full rounded-md border border-[#D4CDC0] px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await authFetch(`/api/ai/client-analyses/${selected.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ staffNotes: editNotes, status: selected.status === 'draft' ? 'reviewed' : selected.status }),
                        });
                        if (res.ok) {
                          onToast('ok', 'Internal notes saved.');
                          await loadData();
                        }
                      }}
                      className="px-4 py-1.5 text-xs font-semibold rounded-md border border-[#D4CDC0] hover:bg-[#FAF9F6] cursor-pointer"
                    >
                      Save Staff Notes
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === 'recommendations' && (
        <div className="space-y-6">
          <form onSubmit={handleGenerateRecs} className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-[#0D1C33]">Generate Transparent Service Recommendations</h3>
            <p className="text-xs text-[#667080]">Recommendations never auto-enroll clients into contracts or invent binding prices.</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                required
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="rounded-md border border-[#D4CDC0] px-3.5 py-2 text-sm bg-white"
              >
                <option value="">Select Client...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.companyName || c.fullName || c.email}</option>
                ))}
              </select>
              <input
                value={recGoals}
                onChange={(e) => setRecGoals(e.target.value)}
                placeholder="Client growth goals & constraints..."
                className="sm:col-span-2 rounded-md border border-[#D4CDC0] px-3.5 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-md bg-[#0D1C33] text-white cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" /> Suggest Catalog Services
            </button>
          </form>

          <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6]">
            {recs.length === 0 ? (
              <p className="p-6 text-sm text-[#667080]">No service recommendations yet.</p>
            ) : (
              recs.map((rec) => (
                <div key={rec.id} className="p-5 flex flex-wrap justify-between gap-4 text-sm">
                  <div className="max-w-2xl space-y-1">
                    <p className="font-mono text-[11px] text-[#667080]">{rec.recRef} · {rec.clientEmail} · {rec.divisionName}</p>
                    <p className="font-bold text-[#0D1C33]">{rec.serviceName}</p>
                    <p className="text-xs text-[#435061]">{rec.rationale}</p>
                    <p className="text-[11px] text-[#667080]">
                      Timeline: {rec.suggestedTimeline || 'TBD'} · {rec.estimatedCostNote}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <StatusText status={rec.status} />
                    <button
                      type="button"
                      onClick={async () => {
                        await authFetch(`/api/ai/recommendations/${rec.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ sharedWithClient: !rec.sharedWithClient }),
                        });
                        onToast('ok', rec.sharedWithClient ? 'Removed from client portal.' : 'Shared with client portal.');
                        await loadData();
                      }}
                      className="px-3 py-1.5 text-xs font-semibold rounded-md border border-[#D4CDC0] hover:bg-[#FAF9F6] cursor-pointer"
                    >
                      {rec.sharedWithClient ? 'Unshare' : 'Share with Client'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
