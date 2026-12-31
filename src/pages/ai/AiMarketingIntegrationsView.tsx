import { Megaphone, PlugZap, RefreshCw, ShieldAlert, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { StatusText } from '../../components/StatusText';
import { authFetch } from '../../lib/firebase';

interface AiMarketingIntegrationsViewProps {
  onToast: (kind: 'ok' | 'err', text: string) => void;
  canUseContent: boolean;
  canManageIntegrations: boolean;
}

export function AiMarketingIntegrationsView({
  onToast,
  canUseContent,
  canManageIntegrations,
}: AiMarketingIntegrationsViewProps) {
  const [subTab, setSubTab] = useState<'studio' | 'integrations'>(canUseContent ? 'studio' : 'integrations');
  const [clients, setClients] = useState<any[]>([]);
  const [integrations, setIntegrations] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);

  // Campaign Generator
  const [clientId, setClientId] = useState('');
  const [platform, setPlatform] = useState('facebook');
  const [objective, setObjective] = useState('Lead Generation');
  const [targetAudience, setTargetAudience] = useState('');
  const [offerSummary, setOfferSummary] = useState('');
  const [adBudget, setAdBudget] = useState('500');
  const [saveDraft, setSaveDraft] = useState(true);
  const [result, setResult] = useState<any | null>(null);

  const loadIntegrations = useCallback(async () => {
    if (!canManageIntegrations) return;
    try {
      const [iRes, lRes] = await Promise.all([
        authFetch('/api/ai/integrations'),
        authFetch('/api/ai/integrations/logs'),
      ]);
      if (iRes.ok) setIntegrations((await iRes.json()).integrations ?? []);
      if (lRes.ok) setLogs((await lRes.json()).logs ?? []);
    } catch {
      onToast('err', 'Failed to load integration statuses.');
    }
  }, [canManageIntegrations, onToast]);

  useEffect(() => {
    void (async () => {
      const res = await authFetch('/api/ops/clients-list');
      if (res.ok) setClients((await res.json()).clients ?? []);
    })();
    void loadIntegrations();
  }, [loadIntegrations]);

  async function handleGenerateCampaign(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authFetch('/api/ai/marketing/generate', {
        method: 'POST',
        body: JSON.stringify({
          clientId: clientId ? Number(clientId) : undefined,
          platform,
          objective,
          targetAudience,
          offerSummary,
          adBudget: Number(adBudget || 0),
          saveAsDraftCampaign: saveDraft && Boolean(clientId),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Campaign draft generation failed.');
      setResult(data);
      onToast(
        'ok',
        data.draftCampaign
          ? `Draft campaign ${data.draftCampaign.campaignRef} saved as "planning" (requires human & client approval).`
          : 'AI campaign plan drafted for human review.'
      );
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
          <h2 className="font-display text-xl font-bold text-[#0D1C33]">AI Marketing Studio &amp; Ad/Analytics Integrations</h2>
          <p className="text-xs text-[#667080] mt-0.5">
            Draft → AI Strategy → Human Review → Client Approval → Official OAuth Authorization → Launch. No auto-launch.
          </p>
        </div>
        <div className="flex gap-2">
          {canUseContent && (
            <button
              type="button"
              onClick={() => setSubTab('studio')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md cursor-pointer ${
                subTab === 'studio' ? 'bg-[#0D1C33] text-white' : 'bg-white border border-[#D4CDC0] text-[#364354]'
              }`}
            >
              <Megaphone className="w-3.5 h-3.5" /> Campaign Studio
            </button>
          )}
          {canManageIntegrations && (
            <button
              type="button"
              onClick={() => setSubTab('integrations')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md cursor-pointer ${
                subTab === 'integrations' ? 'bg-[#0D1C33] text-white' : 'bg-white border border-[#D4CDC0] text-[#364354]'
              }`}
            >
              <PlugZap className="w-3.5 h-3.5" /> OAuth Integrations ({integrations.length})
            </button>
          )}
        </div>
      </div>

      {subTab === 'studio' && canUseContent && (
        <div className="space-y-6">
          <form onSubmit={handleGenerateCampaign} className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <select
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="rounded-md border border-[#D4CDC0] px-3 py-2 text-sm bg-white"
              >
                <option value="">Client (optional for draft save)</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.companyName || c.fullName || c.email}</option>
                ))}
              </select>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="rounded-md border border-[#D4CDC0] px-3 py-2 text-sm bg-white"
              >
                <option value="facebook">Meta — Facebook Ads</option>
                <option value="instagram">Meta — Instagram Ads</option>
                <option value="google_ads">Google Ads</option>
                <option value="tiktok">TikTok Ads</option>
                <option value="youtube_ads">YouTube Ads</option>
              </select>
              <input
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                placeholder="Objective *"
                className="rounded-md border border-[#D4CDC0] px-3 py-2 text-sm"
                required
              />
              <input
                type="number"
                value={adBudget}
                onChange={(e) => setAdBudget(e.target.value)}
                placeholder="Proposed Ad Budget (USD)"
                className="rounded-md border border-[#D4CDC0] px-3 py-2 text-sm"
              />
            </div>
            <input
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              placeholder="Target audience & geography..."
              className="w-full rounded-md border border-[#D4CDC0] px-3.5 py-2 text-sm"
            />
            <textarea
              rows={3}
              value={offerSummary}
              onChange={(e) => setOfferSummary(e.target.value)}
              placeholder="Offer summary, landing page value proposition, and constraints *"
              className="w-full rounded-md border border-[#D4CDC0] px-3.5 py-2 text-sm"
              required
            />
            <label className="flex items-center gap-2 text-xs text-[#435061]">
              <input type="checkbox" checked={saveDraft} onChange={(e) => setSaveDraft(e.target.checked)} />
              Save output into Phase 3 Ad Campaigns queue as <span className="font-semibold">planning</span> (never auto-launches or spends budget)
            </label>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" /> {busy ? 'Drafting Campaign...' : 'Generate Campaign Draft'}
            </button>
          </form>

          {result?.plan && (
            <div className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
              <div className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#B89352]">AI Draft — Requires Human &amp; Client Approval</p>
                  <h3 className="font-display text-lg font-bold text-[#0D1C33]">{result.plan.campaignName}</h3>
                </div>
                {result.draftCampaign && (
                  <span className="font-mono text-xs text-emerald-700 font-semibold">Saved: {result.draftCampaign.campaignRef}</span>
                )}
              </div>
              <p className="text-sm text-[#364354] whitespace-pre-wrap">{result.plan.strategy}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <p className="font-bold text-[#435061] uppercase mb-1">Headlines</p>
                  <ul className="list-disc list-inside space-y-1 text-[#364354]">
                    {(result.plan.headlines ?? []).map((h: string, i: number) => <li key={i}>{h}</li>)}
                  </ul>
                </div>
                <div>
                  <p className="font-bold text-[#435061] uppercase mb-1">CTAs &amp; A/B Test Ideas</p>
                  <ul className="list-disc list-inside space-y-1 text-[#364354]">
                    {[...(result.plan.ctas ?? []), ...(result.plan.abTestIdeas ?? [])].map((h: string, i: number) => <li key={i}>{h}</li>)}
                  </ul>
                </div>
                <div>
                  <p className="font-bold text-[#435061] uppercase mb-1">Ad Copy Variants</p>
                  <ul className="space-y-1.5 text-[#364354]">
                    {(result.plan.adCopyVariants ?? []).map((c: string, i: number) => (
                      <li key={i} className="bg-[#FAF9F6] border border-[#E5E0D6] rounded p-2">{c}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-bold text-[#435061] uppercase mb-1">Keywords &amp; Content Calendar</p>
                  <ul className="list-disc list-inside space-y-1 text-[#364354]">
                    {[...(result.plan.keywords ?? []), ...(result.plan.contentCalendar ?? [])].map((k: string, i: number) => <li key={i}>{k}</li>)}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'integrations' && canManageIntegrations && (
        <div className="space-y-6">
          <div className="rounded-md border border-[#E5E0D6] bg-[#FAF9F6] p-4 flex items-start gap-3 text-xs text-[#364354]">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#0D1C33]" />
            <p>
              <strong>Security Guarantee:</strong> BusinessHub Global never collects or stores social media or ad account passwords. Live syncing activates strictly via official OAuth 2.0 credentials configured in server environment variables. Until configured, manual reporting remains available.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {integrations.map((intg) => (
              <div key={intg.provider} className="bg-white border border-[#E5E0D6] rounded-lg p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{intg.category}</p>
                    <h3 className="font-display text-base font-bold text-[#0D1C33]">{intg.displayName}</h3>
                  </div>
                  <StatusText status={intg.status} />
                </div>
                {intg.missingEnvVars?.length > 0 && (
                  <p className="text-[11px] font-mono text-amber-800 bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5">
                    Missing: {intg.missingEnvVars.join(', ')}
                  </p>
                )}
                {intg.lastError && !intg.missingEnvVars?.length && (
                  <p className="text-[11px] text-[#667080]">{intg.lastError}</p>
                )}
                <p className="text-[11px] text-[#667080]">
                  OAuth Scopes: {(intg.oauthScopes ?? []).join(', ')}
                </p>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await authFetch(`/api/ai/integrations/${intg.provider}/check`, { method: 'POST' });
                      const data = await res.json();
                      onToast(data.envConfigured ? 'ok' : 'err', data.message || 'Status checked.');
                      await loadIntegrations();
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-md border border-[#D4CDC0] hover:bg-[#FAF9F6] cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Check Status
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await authFetch(`/api/ai/integrations/${intg.provider}/disconnect`, { method: 'POST' });
                      if (res.ok) {
                        onToast('ok', `${intg.displayName} marked disconnected.`);
                        await loadIntegrations();
                      }
                    }}
                    className="px-3 py-1.5 text-xs font-semibold rounded-md border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    Revoke / Disconnect
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6]">
            <div className="px-5 py-3 bg-[#FAF9F6] font-display text-sm font-bold text-[#0D1C33]">Integration Audit Logs</div>
            {logs.length === 0 ? (
              <p className="p-5 text-xs text-[#667080]">No integration status checks logged yet.</p>
            ) : (
              logs.map((l) => (
                <div key={l.id} className="px-5 py-2.5 flex flex-wrap justify-between gap-2 text-xs">
                  <span>
                    <span className="font-mono text-[#1E4E8C] mr-2">{l.provider}</span>
                    <span className="text-[#364354]">{l.message}</span>
                  </span>
                  <span className="text-slate-400 tabular-nums">{new Date(l.createdAt).toLocaleString()}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
