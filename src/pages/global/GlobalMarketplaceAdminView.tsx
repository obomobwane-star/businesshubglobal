import { Plus, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { authFetch } from '../../lib/firebase';
import {
  formatAvailability,
  formatIntlDelivery,
  type IntlCategory,
  type IntlCountry,
  type IntlResearchSource,
  type IntlService,
} from './intlShared';

interface IntlRequestRow {
  id: number;
  requestRef: string;
  countrySlug: string;
  serviceTitle: string;
  customerName: string;
  customerEmail: string;
  customerType: string;
  urgency: string;
  preferredCurrency: string;
  quotedAmount: string | null;
  status: string;
  description: string;
  linkedCrmLeadId: number | null;
  createdAt: string;
}

interface IntlDisputeRow {
  id: number;
  disputeRef: string;
  requestId: number;
  reason: string;
  details: string;
  status: string;
  resolutionNote: string;
}

interface GlobalMarketplaceAdminViewProps {
  onToast: (kind: 'ok' | 'err', text: string) => void;
}

const REQUEST_STATUSES = [
  'draft',
  'submitted',
  'awaiting_review',
  'awaiting_documents',
  'quoted',
  'awaiting_customer_approval',
  'awaiting_payment',
  'assigned',
  'in_progress',
  'pending_customer_action',
  'pending_official_authority',
  'under_review',
  'revision_requested',
  'completed',
  'cancelled',
  'disputed',
];

const inputCls =
  'w-full rounded-md border border-[#D4CDC0] bg-white px-3 py-2 text-sm text-[#0D1726] focus:outline-none focus:border-[#1E4E8C]';

export function GlobalMarketplaceAdminView({ onToast }: GlobalMarketplaceAdminViewProps) {
  const [subTab, setSubTab] = useState<'overview' | 'countries' | 'services' | 'research' | 'requests'>('overview');
  const [busy, setBusy] = useState(false);

  const [countries, setCountries] = useState<IntlCountry[]>([]);
  const [categories, setCategories] = useState<IntlCategory[]>([]);
  const [services, setServices] = useState<IntlService[]>([]);
  const [sources, setSources] = useState<IntlResearchSource[]>([]);
  const [requests, setRequests] = useState<IntlRequestRow[]>([]);
  const [disputes, setDisputes] = useState<IntlDisputeRow[]>([]);

  // New country form
  const [showNewCnt, setShowNewCnt] = useState(false);
  const [cntName, setCntName] = useState('');
  const [cntIso, setCntIso] = useState('');
  const [cntRegion, setCntRegion] = useState('other');
  const [cntCurrency, setCntCurrency] = useState('USD');
  const [cntPortalUrl, setCntPortalUrl] = useState('');
  const [cntPortalLabel, setCntPortalLabel] = useState('');

  // New research source form
  const [showNewSrc, setShowNewSrc] = useState(false);
  const [srcCountry, setSrcCountry] = useState('united-kingdom');
  const [srcName, setSrcName] = useState('');
  const [srcUrl, setSrcUrl] = useState('');
  const [srcNotes, setSrcNotes] = useState('');

  // New service form
  const [showNewSvc, setShowNewSvc] = useState(false);
  const [svcTitle, setSvcTitle] = useState('');
  const [svcCat, setSvcCat] = useState('government-public-admin');
  const [svcSummary, setSvcSummary] = useState('');

  const loadAll = useCallback(async () => {
    setBusy(true);
    try {
      const [cRes, sRes, rRes, qRes] = await Promise.all([
        authFetch('/api/intl/admin/countries'),
        authFetch('/api/intl/admin/services'),
        authFetch('/api/intl/admin/research'),
        authFetch('/api/intl/admin/requests'),
      ]);
      if (cRes.ok) {
        const d = await cRes.json();
        setCountries(Array.isArray(d.countries) ? d.countries : []);
      }
      if (sRes.ok) {
        const d = await sRes.json();
        setCategories(Array.isArray(d.categories) ? d.categories : []);
        setServices(Array.isArray(d.services) ? d.services : []);
      }
      if (rRes.ok) {
        const d = await rRes.json();
        setSources(Array.isArray(d.sources) ? d.sources : []);
      }
      if (qRes.ok) {
        const d = await qRes.json();
        setRequests(Array.isArray(d.requests) ? d.requests : []);
        setDisputes(Array.isArray(d.disputes) ? d.disputes : []);
      }
    } catch {
      onToast('err', 'Failed to load international marketplace data.');
    } finally {
      setBusy(false);
    }
  }, [onToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleSeed(forceUpdate = false) {
    setBusy(true);
    try {
      const res = await authFetch('/api/intl/admin/seed', {
        method: 'POST',
        body: JSON.stringify({ forceUpdate }),
      });
      const d = await res.json();
      if (!res.ok) {
        onToast('err', d.error || 'Sync failed.');
        return;
      }
      onToast('ok', `Synced ${d.countries} markets, ${d.categories} categories, ${d.services} services.`);
      await loadAll();
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateCountry(id: number, patch: Record<string, unknown>) {
    const res = await authFetch(`/api/intl/admin/countries/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    const d = await res.json();
    if (!res.ok) {
      onToast('err', d.error || 'Update failed.');
      return;
    }
    setCountries((prev) => prev.map((c) => (c.id === id ? d.country : c)));
  }

  async function handleAddCountry(e: FormEvent) {
    e.preventDefault();
    const res = await authFetch('/api/intl/admin/countries', {
      method: 'POST',
      body: JSON.stringify({
        name: cntName,
        isoCode: cntIso,
        regionGroup: cntRegion,
        defaultCurrency: cntCurrency,
        officialPortalLabel: cntPortalLabel,
        officialPortalUrl: cntPortalUrl,
        availabilityStatus: 'awaiting_verification',
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      onToast('err', d.error || 'Could not add country.');
      return;
    }
    setCntName('');
    setCntIso('');
    setCntPortalLabel('');
    setCntPortalUrl('');
    setShowNewCnt(false);
    onToast('ok', `Added ${d.country.name}.`);
    await loadAll();
  }

  async function handleAddService(e: FormEvent) {
    e.preventDefault();
    const res = await authFetch('/api/intl/admin/services', {
      method: 'POST',
      body: JSON.stringify({
        title: svcTitle,
        categorySlug: svcCat,
        summary: svcSummary,
        remoteAvailable: true,
        isAvailable: true,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      onToast('err', d.error || 'Could not add service.');
      return;
    }
    setSvcTitle('');
    setSvcSummary('');
    setShowNewSvc(false);
    onToast('ok', `Added "${d.service.title}".`);
    await loadAll();
  }

  async function handleAddResearch(e: FormEvent) {
    e.preventDefault();
    const res = await authFetch('/api/intl/admin/research', {
      method: 'POST',
      body: JSON.stringify({
        countrySlug: srcCountry,
        sourceName: srcName,
        officialUrl: srcUrl,
        demandNotes: srcNotes,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      onToast('err', d.error || 'Could not add research source.');
      return;
    }
    setSrcName('');
    setSrcUrl('');
    setSrcNotes('');
    setShowNewSrc(false);
    onToast('ok', 'Added official reference source.');
    await loadAll();
  }

  async function handleUpdateRequest(id: number, patch: Record<string, unknown>) {
    const res = await authFetch(`/api/intl/admin/requests/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    const d = await res.json();
    if (!res.ok) {
      onToast('err', d.error || 'Update failed.');
      return;
    }
    setRequests((prev) => prev.map((r) => (r.id === id ? d.request : r)));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E0D6] pb-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'overview', label: 'Overview & Sync' },
            { id: 'countries', label: `Countries (${countries.length})` },
            { id: 'services', label: `Services (${services.length})` },
            { id: 'research', label: `Research Sources (${sources.length})` },
            { id: 'requests', label: `Requests (${requests.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as typeof subTab)}
              className={`px-3.5 py-2 rounded-md text-xs font-semibold cursor-pointer ${
                subTab === t.id ? 'bg-[#0D1C33] text-white' : 'bg-white border border-[#E5E0D6] text-[#364354] hover:bg-[#F2EFE9]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => void loadAll()} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#435061] hover:text-[#0D1C33] cursor-pointer">
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} aria-hidden="true" />
          Refresh
        </button>
      </div>

      {subTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E5E0D6] rounded-lg p-5">
              <p className="text-xs text-[#667080]">Total Markets</p>
              <p className="font-display text-2xl font-bold text-[#0D1C33] mt-1 tabular-nums">{countries.length}</p>
            </div>
            <div className="bg-white border border-[#E5E0D6] rounded-lg p-5">
              <p className="text-xs text-[#667080]">Active / Partial Markets</p>
              <p className="font-display text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
                {countries.filter((c) => c.availabilityStatus === 'available' || c.availabilityStatus === 'partial').length}
              </p>
            </div>
            <div className="bg-white border border-[#E5E0D6] rounded-lg p-5">
              <p className="text-xs text-[#667080]">Official Sources</p>
              <p className="font-display text-2xl font-bold text-[#1E4E8C] mt-1 tabular-nums">{sources.length}</p>
            </div>
            <div className="bg-white border border-[#E5E0D6] rounded-lg p-5">
              <p className="text-xs text-[#667080]">Open Disputes</p>
              <p className="font-display text-2xl font-bold text-amber-700 mt-1 tabular-nums">
                {disputes.filter((d) => d.status === 'open' || d.status === 'investigating').length}
              </p>
            </div>
          </div>
          <div className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#0D1C33]">International Catalog Sync</h2>
            <p className="text-sm text-[#435061] max-w-2xl">
              Syncs countries, sub-regions, categories A–N, master services, verified country overrides, global packages, and official portal sources idempotently into PostgreSQL.
            </p>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={() => void handleSeed(false)} className="px-4 py-2 rounded-md bg-[#0D1C33] text-white text-xs font-semibold cursor-pointer">
                Sync Missing Records
              </button>
              <button type="button" onClick={() => void handleSeed(true)} className="px-4 py-2 rounded-md border border-[#D4CDC0] text-xs font-semibold cursor-pointer">
                Refresh Official Seed Data
              </button>
            </div>
          </div>
        </div>
      )}

      {subTab === 'countries' && (
        <div className="space-y-4">
          <button type="button" onClick={() => setShowNewCnt((p) => !p)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#0D1C33] text-white text-xs font-semibold cursor-pointer">
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add New Country / Market
          </button>
          {showNewCnt && (
            <form onSubmit={handleAddCountry} className="bg-white border border-[#E5E0D6] rounded-lg p-5 grid grid-cols-1 md:grid-cols-3 gap-3">
              <input required value={cntName} onChange={(e) => setCntName(e.target.value)} placeholder="Country name" className={inputCls} />
              <input required maxLength={3} value={cntIso} onChange={(e) => setCntIso(e.target.value)} placeholder="ISO Code (e.g., NZ)" className={inputCls} />
              <select value={cntRegion} onChange={(e) => setCntRegion(e.target.value)} className={inputCls}>
                <option value="priority">Priority</option>
                <option value="europe">Europe</option>
                <option value="asia">Asia</option>
                <option value="africa">Africa</option>
                <option value="latin_america">Latin America</option>
                <option value="other">Other</option>
              </select>
              <input value={cntCurrency} onChange={(e) => setCntCurrency(e.target.value)} placeholder="Currency (e.g., EUR)" className={inputCls} />
              <input value={cntPortalLabel} onChange={(e) => setCntPortalLabel(e.target.value)} placeholder="Official Portal Label" className={inputCls} />
              <input value={cntPortalUrl} onChange={(e) => setCntPortalUrl(e.target.value)} placeholder="Official Portal URL" className={inputCls} />
              <div className="md:col-span-3 flex gap-2">
                <button type="submit" className="px-4 py-2 rounded-md bg-[#0D1C33] text-white text-xs font-semibold cursor-pointer">Save Country</button>
                <button type="button" onClick={() => setShowNewCnt(false)} className="px-4 py-2 rounded-md border border-[#D4CDC0] text-xs cursor-pointer">Cancel</button>
              </div>
            </form>
          )}
          <div className="bg-white border border-[#E5E0D6] rounded-lg overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF9F6] border-b border-[#E5E0D6] text-[#435061]">
                <tr>
                  <th className="py-3 px-4">Country</th>
                  <th className="py-3 px-4">Region</th>
                  <th className="py-3 px-4">Currency</th>
                  <th className="py-3 px-4">Availability</th>
                  <th className="py-3 px-4">SEO Indexed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6]">
                {countries.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 px-4 font-medium text-[#0D1C33]">
                      <span className="font-mono text-[10px] text-slate-400 mr-2">{c.isoCode}</span>
                      {c.name}
                    </td>
                    <td className="py-3 px-4 capitalize text-[#435061]">{c.regionGroup.replace('_', ' ')}</td>
                    <td className="py-3 px-4 font-mono text-[#435061]">{c.defaultCurrency}</td>
                    <td className="py-3 px-4">
                      <select
                        value={c.availabilityStatus}
                        onChange={(e) => void handleUpdateCountry(c.id, { availabilityStatus: e.target.value })}
                        className={`rounded border border-[#D4CDC0] px-2 py-1 text-xs ${formatAvailability(c.availabilityStatus).cls}`}
                      >
                        <option value="available">available</option>
                        <option value="partial">partial</option>
                        <option value="awaiting_verification">awaiting_verification</option>
                        <option value="unavailable">unavailable</option>
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => void handleUpdateCountry(c.id, { isIndexable: !c.isIndexable })}
                        className={`font-semibold cursor-pointer ${c.isIndexable ? 'text-emerald-700' : 'text-slate-400'}`}
                      >
                        {c.isIndexable ? 'Indexed' : 'Noindex'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'services' && (
        <div className="space-y-4">
          <button type="button" onClick={() => setShowNewSvc((p) => !p)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#0D1C33] text-white text-xs font-semibold cursor-pointer">
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add Global Service
          </button>
          {showNewSvc && (
            <form onSubmit={handleAddService} className="bg-white border border-[#E5E0D6] rounded-lg p-5 grid grid-cols-1 md:grid-cols-2 gap-3">
              <input required value={svcTitle} onChange={(e) => setSvcTitle(e.target.value)} placeholder="Service title" className={inputCls} />
              <select value={svcCat} onChange={(e) => setSvcCat(e.target.value)} className={inputCls}>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.code}. {c.shortName}</option>
                ))}
              </select>
              <textarea required rows={2} value={svcSummary} onChange={(e) => setSvcSummary(e.target.value)} placeholder="Honest summary" className={`${inputCls} md:col-span-2`} />
              <div className="md:col-span-2 flex gap-2">
                <button type="submit" className="px-4 py-2 rounded-md bg-[#0D1C33] text-white text-xs font-semibold cursor-pointer">Save Service</button>
                <button type="button" onClick={() => setShowNewSvc(false)} className="px-4 py-2 rounded-md border border-[#D4CDC0] text-xs cursor-pointer">Cancel</button>
              </div>
            </form>
          )}
          <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6] text-xs">
            {services.map((s) => (
              <div key={s.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-display text-sm font-bold text-[#0D1C33]">{s.title}</p>
                  <p className="text-[#667080]">{s.categorySlug} · {formatIntlDelivery(s.deliveryType)}</p>
                </div>
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={async () => {
                      await authFetch(`/api/intl/admin/services/${s.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ isFeatured: !s.isFeatured }),
                      });
                      setServices((prev) => prev.map((x) => (x.id === s.id ? { ...x, isFeatured: !x.isFeatured } : x)));
                    }}
                    className={`font-semibold cursor-pointer ${s.isFeatured ? 'text-[#B89352]' : 'text-slate-400'}`}
                  >
                    {s.isFeatured ? 'Featured' : 'Standard'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await authFetch(`/api/intl/admin/services/${s.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ isAvailable: !s.isAvailable }),
                      });
                      setServices((prev) => prev.map((x) => (x.id === s.id ? { ...x, isAvailable: !x.isAvailable } : x)));
                    }}
                    className={`font-semibold cursor-pointer ${s.isAvailable ? 'text-emerald-700' : 'text-red-600'}`}
                  >
                    {s.isAvailable ? 'Live' : 'Hidden'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'research' && (
        <div className="space-y-4">
          <button type="button" onClick={() => setShowNewSrc((p) => !p)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#0D1C33] text-white text-xs font-semibold cursor-pointer">
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Log Verified Official Source
          </button>
          {showNewSrc && (
            <form onSubmit={handleAddResearch} className="bg-white border border-[#E5E0D6] rounded-lg p-5 grid grid-cols-1 md:grid-cols-2 gap-3">
              <select value={srcCountry} onChange={(e) => setSrcCountry(e.target.value)} className={inputCls}>
                {countries.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.name}</option>
                ))}
              </select>
              <input required value={srcName} onChange={(e) => setSrcName(e.target.value)} placeholder="Official agency / portal name" className={inputCls} />
              <input required value={srcUrl} onChange={(e) => setSrcUrl(e.target.value)} placeholder="https://official-domain..." className={inputCls} />
              <input value={srcNotes} onChange={(e) => setSrcNotes(e.target.value)} placeholder="Research notes (no invented demand stats)" className={inputCls} />
              <div className="md:col-span-2 flex gap-2">
                <button type="submit" className="px-4 py-2 rounded-md bg-[#0D1C33] text-white text-xs font-semibold cursor-pointer">Save Source</button>
                <button type="button" onClick={() => setShowNewSrc(false)} className="px-4 py-2 rounded-md border border-[#D4CDC0] text-xs cursor-pointer">Cancel</button>
              </div>
            </form>
          )}
          <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6] text-xs">
            {sources.map((src) => (
              <div key={src.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-[#0D1C33]">{src.sourceName} <span className="text-slate-400">({src.countrySlug})</span></p>
                  <p className="font-mono text-[11px] text-[#1E4E8C]">{src.officialUrl}</p>
                  <p className="text-[#667080] mt-0.5">{src.demandNotes}</p>
                </div>
                <span className="text-slate-400 tabular-nums">Checked {src.lastCheckedAt}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'requests' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6] text-xs">
            {requests.length === 0 ? (
              <p className="p-8 text-center text-[#667080]">No international customer requests yet.</p>
            ) : (
              requests.map((r) => (
                <div key={r.id} className="p-5 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-[11px] font-bold text-[#1E4E8C]">{r.requestRef} · {r.countrySlug}</p>
                      <h3 className="font-display text-sm font-bold text-[#0D1C33]">{r.serviceTitle}</h3>
                      <p className="text-[#435061]">{r.customerName} · {r.customerEmail} · {r.customerType} · {r.urgency}</p>
                    </div>
                    <select
                      aria-label="Request workflow status"
                      value={r.status}
                      onChange={(e) => void handleUpdateRequest(r.id, { status: e.target.value })}
                      className="rounded border border-[#D4CDC0] px-2 py-1 text-xs bg-white"
                    >
                      {REQUEST_STATUSES.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>
                  <p className="bg-[#FAF9F6] border border-slate-100 rounded p-3 text-[#364354]">{r.description}</p>
                  <p className="text-[11px] text-slate-400">CRM Lead ID: {r.linkedCrmLeadId ?? '—'} · Currency: {r.preferredCurrency}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
