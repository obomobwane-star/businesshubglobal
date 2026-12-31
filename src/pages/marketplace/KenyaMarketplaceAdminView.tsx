import { Plus, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { authFetch } from '../../lib/firebase';
import {
  formatDeliveryType,
  formatPricingModel,
  formatProviderType,
  type MarketplaceCategory,
  type MarketplaceCounty,
  type MarketplaceProvider,
  type MarketplaceService,
} from './marketplaceShared';

interface MarketplaceRequestRow {
  id: number;
  requestRef: string;
  serviceTitle: string;
  countySlug: string;
  providerId: number | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  description: string;
  preferredModel: string;
  status: string;
  linkedCrmLeadId: number | null;
  linkedServiceRequestId: number | null;
  adminNotes: string;
  createdAt: string;
}

interface KenyaMarketplaceAdminViewProps {
  onToast: (kind: 'ok' | 'err', text: string) => void;
  canVerifyProviders: boolean;
}

const inputCls =
  'w-full rounded-md border border-[#D4CDC0] bg-white px-3 py-2 text-sm text-[#0D1726] focus:outline-none focus:border-[#1E4E8C]';

export function KenyaMarketplaceAdminView({
  onToast,
  canVerifyProviders,
}: KenyaMarketplaceAdminViewProps) {
  const [subTab, setSubTab] = useState<'overview' | 'services' | 'counties' | 'providers' | 'requests'>('overview');
  const [busy, setBusy] = useState(false);

  const [categories, setCategories] = useState<MarketplaceCategory[]>([]);
  const [services, setServices] = useState<MarketplaceService[]>([]);
  const [counties, setCounties] = useState<MarketplaceCounty[]>([]);
  const [providers, setProviders] = useState<MarketplaceProvider[]>([]);
  const [requests, setRequests] = useState<MarketplaceRequestRow[]>([]);
  const [svcSearch, setSvcSearch] = useState('');

  // Add Service form
  const [showNewSvc, setShowNewSvc] = useState(false);
  const [newSvcTitle, setNewSvcTitle] = useState('');
  const [newSvcCat, setNewSvcCat] = useState('ecitizen-government');
  const [newSvcSubcat, setNewSvcSubcat] = useState('');
  const [newSvcSummary, setNewSvcSummary] = useState('');
  const [newSvcFee, setNewSvcFee] = useState('');
  const [newSvcOfficialUrl, setNewSvcOfficialUrl] = useState('');
  const [newSvcOfficialLabel, setNewSvcOfficialLabel] = useState('');

  // Add Provider form
  const [showNewPro, setShowNewPro] = useState(false);
  const [proName, setProName] = useState('');
  const [proBiz, setProBiz] = useState('');
  const [proType, setProType] = useState('independent_pro');
  const [proCat, setProCat] = useState('kra-tax-compliance');
  const [proSpecialty, setProSpecialty] = useState('');
  const [proQual, setProQual] = useState('');
  const [proLicense, setProLicense] = useState('');
  const [proCounties, setProCounties] = useState('nairobi');
  const [proPricing, setProPricing] = useState('Request quote');

  // Inline edit state for County
  const [editingCountyId, setEditingCountyId] = useState<number | null>(null);
  const [editCountyUrl, setEditCountyUrl] = useState('');
  const [editCountyNote, setEditCountyNote] = useState('');

  const loadAll = useCallback(async () => {
    setBusy(true);
    try {
      const [sRes, cRes, pRes, rRes] = await Promise.all([
        authFetch('/api/marketplace/admin/services'),
        authFetch('/api/marketplace/admin/counties'),
        authFetch('/api/marketplace/admin/providers'),
        authFetch('/api/marketplace/admin/requests'),
      ]);
      if (sRes.ok) {
        const d = await sRes.json();
        setCategories(Array.isArray(d.categories) ? d.categories : []);
        setServices(Array.isArray(d.services) ? d.services : []);
      }
      if (cRes.ok) {
        const d = await cRes.json();
        setCounties(Array.isArray(d.counties) ? d.counties : []);
      }
      if (pRes.ok) {
        const d = await pRes.json();
        setProviders(Array.isArray(d.providers) ? d.providers : []);
      }
      if (rRes.ok) {
        const d = await rRes.json();
        setRequests(Array.isArray(d.requests) ? d.requests : []);
      }
    } catch {
      onToast('err', 'Failed to load Kenya Marketplace data.');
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
      const res = await authFetch('/api/marketplace/admin/seed', {
        method: 'POST',
        body: JSON.stringify({ forceUpdate }),
      });
      const d = await res.json();
      if (!res.ok) {
        onToast('err', d.error || 'Sync failed.');
        return;
      }
      onToast(
        'ok',
        `Synced ${d.categoriesProcessed} categories, ${d.countiesProcessed} counties, and ${d.servicesProcessed} services.`
      );
      await loadAll();
    } catch {
      onToast('err', 'Catalog sync request failed.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateService(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const officialLinks =
        newSvcOfficialUrl.trim() && newSvcOfficialLabel.trim()
          ? [{ label: newSvcOfficialLabel.trim(), url: newSvcOfficialUrl.trim() }]
          : [];
      const res = await authFetch('/api/marketplace/admin/services', {
        method: 'POST',
        body: JSON.stringify({
          title: newSvcTitle,
          categorySlug: newSvcCat,
          subcategory: newSvcSubcat,
          summary: newSvcSummary,
          serviceFeeAmount: newSvcFee || null,
          pricingModel: newSvcFee ? 'fixed_price' : 'custom_quote',
          currency: 'KES',
          officialLinks,
          isAvailable: true,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        onToast('err', d.error || 'Could not create service.');
        return;
      }
      onToast('ok', `Added service "${d.service.title}".`);
      setNewSvcTitle('');
      setNewSvcSubcat('');
      setNewSvcSummary('');
      setNewSvcFee('');
      setNewSvcOfficialUrl('');
      setNewSvcOfficialLabel('');
      setShowNewSvc(false);
      await loadAll();
    } catch {
      onToast('err', 'Failed to create service.');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleService(svc: MarketplaceService, field: 'isAvailable' | 'isFeatured') {
    const res = await authFetch(`/api/marketplace/admin/services/${svc.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ [field]: !svc[field] }),
    });
    if (!res.ok) {
      onToast('err', 'Failed to update service.');
      return;
    }
    setServices((prev) =>
      prev.map((s) => (s.id === svc.id ? { ...s, [field]: !svc[field] } : s))
    );
  }

  async function handleArchiveService(id: number) {
    const res = await authFetch(`/api/marketplace/admin/services/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      onToast('err', 'Failed to archive service.');
      return;
    }
    setServices((prev) => prev.map((s) => (s.id === id ? { ...s, isAvailable: false } : s)));
    onToast('ok', 'Service hidden from public catalog.');
  }

  async function handleSaveCounty(id: number) {
    const res = await authFetch(`/api/marketplace/admin/counties/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        officialPortalUrl: editCountyUrl,
        onlineReadinessNote: editCountyNote,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      onToast('err', d.error || 'Failed to update county.');
      return;
    }
    setCounties((prev) => prev.map((c) => (c.id === id ? d.county : c)));
    setEditingCountyId(null);
    onToast('ok', `Updated ${d.county.name} County.`);
  }

  async function handleCreateProvider(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const countiesServed = proCounties
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      const res = await authFetch('/api/marketplace/admin/providers', {
        method: 'POST',
        body: JSON.stringify({
          fullName: proName,
          businessName: proBiz,
          providerType: proType,
          categorySlug: proCat,
          specialty: proSpecialty,
          qualifications: proQual,
          licenseReference: proLicense,
          countiesServed,
          pricingNote: proPricing,
          verificationStatus: 'pending_verification',
          isPublic: false,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        onToast('err', d.error || 'Failed to add provider.');
        return;
      }
      onToast('ok', `Provider ${d.provider.providerRef} added as pending verification.`);
      setProName('');
      setProBiz('');
      setProSpecialty('');
      setProQual('');
      setProLicense('');
      setShowNewPro(false);
      await loadAll();
    } catch {
      onToast('err', 'Error creating provider.');
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateProvider(id: number, patch: Record<string, unknown>) {
    const res = await authFetch(`/api/marketplace/admin/providers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    const d = await res.json();
    if (!res.ok) {
      onToast('err', d.error || 'Could not update provider.');
      return;
    }
    setProviders((prev) => prev.map((p) => (p.id === id ? d.provider : p)));
    onToast('ok', 'Provider updated.');
  }

  async function handleUpdateRequest(id: number, patch: Record<string, unknown>) {
    const res = await authFetch(`/api/marketplace/admin/requests/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    const d = await res.json();
    if (!res.ok) {
      onToast('err', d.error || 'Failed to update request.');
      return;
    }
    setRequests((prev) => prev.map((r) => (r.id === id ? d.request : r)));
  }

  const filteredServices = services.filter((s) => {
    const q = svcSearch.trim().toLowerCase();
    if (!q) return true;
    return `${s.title} ${s.categorySlug} ${s.subcategory} ${s.slug}`.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E0D6] pb-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'overview', label: 'Overview & Sync' },
            { id: 'services', label: `Services (${services.length})` },
            { id: 'counties', label: `Counties (${counties.length})` },
            { id: 'providers', label: `Providers (${providers.length})` },
            { id: 'requests', label: `Requests (${requests.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as typeof subTab)}
              className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                subTab === tab.id
                  ? 'bg-[#0D1C33] text-white'
                  : 'bg-white border border-[#E5E0D6] text-[#364354] hover:bg-[#F2EFE9]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={busy}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#435061] hover:text-[#0D1C33] cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} aria-hidden="true" />
          Refresh
        </button>
      </div>

      {/* OVERVIEW */}
      {subTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E5E0D6] rounded-lg p-5">
              <p className="text-xs text-[#667080]">Categories</p>
              <p className="font-display text-2xl font-bold text-[#0D1C33] mt-1 tabular-nums">{categories.length}</p>
            </div>
            <div className="bg-white border border-[#E5E0D6] rounded-lg p-5">
              <p className="text-xs text-[#667080]">Active Services</p>
              <p className="font-display text-2xl font-bold text-[#0D1C33] mt-1 tabular-nums">
                {services.filter((s) => s.isAvailable).length}
              </p>
            </div>
            <div className="bg-white border border-[#E5E0D6] rounded-lg p-5">
              <p className="text-xs text-[#667080]">Verified Providers</p>
              <p className="font-display text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
                {providers.filter((p) => p.verificationStatus === 'verified').length}
              </p>
            </div>
            <div className="bg-white border border-[#E5E0D6] rounded-lg p-5">
              <p className="text-xs text-[#667080]">Open Customer Requests</p>
              <p className="font-display text-2xl font-bold text-[#1E4E8C] mt-1 tabular-nums">
                {requests.filter((r) => r.status !== 'completed' && r.status !== 'cancelled').length}
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#E5E0D6] rounded-lg p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-[#0D1C33]">Researched Kenya Catalog Synchronization</h2>
            <p className="text-sm text-[#435061] leading-relaxed max-w-2xl">
              Idempotently inserts missing verified Kenyan categories (23), counties (47), and official-link-backed services (57) into Cloud SQL PostgreSQL. Existing admin edits are preserved by default. Zero fake providers or reviews are ever inserted.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSeed(false)}
                className="px-4 py-2.5 rounded-md bg-[#0D1C33] text-white text-xs font-semibold hover:bg-[#1E4E8C] disabled:opacity-60 cursor-pointer"
              >
                Sync Missing Catalog Items
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSeed(true)}
                className="px-4 py-2.5 rounded-md border border-[#D4CDC0] text-[#364354] text-xs font-semibold hover:border-[#0D1C33] disabled:opacity-60 cursor-pointer"
              >
                Refresh Official Seed Copy (Overwrite Defaults)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SERVICES */}
      {subTab === 'services' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="search"
              value={svcSearch}
              onChange={(e) => setSvcSearch(e.target.value)}
              placeholder="Search services by title, category, or slug..."
              className="w-full sm:max-w-sm rounded-md border border-[#D4CDC0] px-3 py-2 text-sm bg-white"
            />
            <button
              type="button"
              onClick={() => setShowNewSvc((p) => !p)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#0D1C33] text-white text-xs font-semibold hover:bg-[#1E4E8C] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add Service
            </button>
          </div>

          {showNewSvc && (
            <form onSubmit={handleCreateService} className="bg-white border border-[#E5E0D6] rounded-lg p-5 grid grid-cols-1 md:grid-cols-2 gap-3">
              <input required value={newSvcTitle} onChange={(e) => setNewSvcTitle(e.target.value)} placeholder="Service title" className={inputCls} />
              <select value={newSvcCat} onChange={(e) => setNewSvcCat(e.target.value)} className={inputCls}>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.shortName}</option>
                ))}
              </select>
              <input value={newSvcSubcat} onChange={(e) => setNewSvcSubcat(e.target.value)} placeholder="Subcategory (e.g., Permits)" className={inputCls} />
              <input type="number" min="0" value={newSvcFee} onChange={(e) => setNewSvcFee(e.target.value)} placeholder="KES Assistance Fee (optional)" className={inputCls} />
              <input value={newSvcOfficialLabel} onChange={(e) => setNewSvcOfficialLabel(e.target.value)} placeholder="Official Portal Label (optional)" className={inputCls} />
              <input value={newSvcOfficialUrl} onChange={(e) => setNewSvcOfficialUrl(e.target.value)} placeholder="Official Portal URL (https://...)" className={inputCls} />
              <textarea required rows={2} value={newSvcSummary} onChange={(e) => setNewSvcSummary(e.target.value)} placeholder="Short honest summary" className={`${inputCls} md:col-span-2`} />
              <div className="md:col-span-2 flex gap-2">
                <button type="submit" disabled={busy} className="px-4 py-2 rounded-md bg-[#0D1C33] text-white text-xs font-semibold cursor-pointer">Save Service</button>
                <button type="button" onClick={() => setShowNewSvc(false)} className="px-4 py-2 rounded-md border border-[#D4CDC0] text-xs font-semibold cursor-pointer">Cancel</button>
              </div>
            </form>
          )}

          <div className="bg-white border border-[#E5E0D6] rounded-lg overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF9F6] border-b border-[#E5E0D6] text-[#435061]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Service</th>
                  <th className="py-3 px-4 font-semibold">Category</th>
                  <th className="py-3 px-4 font-semibold">Mode / Model</th>
                  <th className="py-3 px-4 font-semibold">Featured</th>
                  <th className="py-3 px-4 font-semibold">Visible</th>
                  <th className="py-3 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE6]">
                {filteredServices.map((svc) => (
                  <tr key={svc.id} className="hover:bg-[#FAF9F6]">
                    <td className="py-3 px-4 font-medium text-[#0D1C33] max-w-xs">
                      <p className="truncate">{svc.title}</p>
                      <p className="font-mono text-[10px] text-slate-400">{svc.slug}</p>
                    </td>
                    <td className="py-3 px-4 text-[#435061]">{svc.categorySlug}</td>
                    <td className="py-3 px-4 text-[#435061]">
                      <p>{formatDeliveryType(svc.deliveryType)}</p>
                      <p className="text-[10px] text-slate-400">{formatPricingModel(svc.pricingModel)}</p>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => void handleToggleService(svc, 'isFeatured')}
                        className={`font-semibold cursor-pointer ${svc.isFeatured ? 'text-[#B89352]' : 'text-slate-400'}`}
                      >
                        {svc.isFeatured ? 'Featured' : 'Standard'}
                      </button>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => void handleToggleService(svc, 'isAvailable')}
                        className={`font-semibold cursor-pointer ${svc.isAvailable ? 'text-emerald-700' : 'text-red-600'}`}
                      >
                        {svc.isAvailable ? 'Live' : 'Hidden'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        aria-label="Hide service"
                        onClick={() => void handleArchiveService(svc.id)}
                        className="text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* COUNTIES */}
      {subTab === 'counties' && (
        <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6]">
          {counties.map((cnt) => {
            const isEditing = editingCountyId === cnt.id;
            return (
              <div key={cnt.id} className="p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-[#1E4E8C] mr-2">{cnt.code}</span>
                    <span className="font-display text-sm font-bold text-[#0D1C33]">{cnt.name}</span>
                    <span className="text-xs text-[#667080] ml-2">({cnt.region})</span>
                  </div>
                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCountyId(cnt.id);
                        setEditCountyUrl(cnt.officialPortalUrl || '');
                        setEditCountyNote(cnt.onlineReadinessNote || '');
                      }}
                      className="text-xs font-semibold text-[#1E4E8C] hover:underline cursor-pointer"
                    >
                      Edit portal &amp; note
                    </button>
                  )}
                </div>

                {isEditing ? (
                  <div className="space-y-2">
                    <input value={editCountyUrl} onChange={(e) => setEditCountyUrl(e.target.value)} placeholder="Official county portal URL (https://...)" className={inputCls} />
                    <textarea rows={2} value={editCountyNote} onChange={(e) => setEditCountyNote(e.target.value)} className={inputCls} />
                    <div className="flex gap-2">
                      <button type="button" onClick={() => void handleSaveCounty(cnt.id)} className="px-3 py-1.5 rounded bg-[#0D1C33] text-white text-xs font-semibold cursor-pointer">Save</button>
                      <button type="button" onClick={() => setEditingCountyId(null)} className="px-3 py-1.5 rounded border border-[#D4CDC0] text-xs font-semibold cursor-pointer">Cancel</button>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-[#435061] space-y-1">
                    {cnt.officialPortalUrl && (
                      <p className="font-mono text-[11px] text-[#1E4E8C]">{cnt.officialPortalUrl}</p>
                    )}
                    <p>{cnt.onlineReadinessNote}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* PROVIDERS */}
      {subTab === 'providers' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#435061]">
              {canVerifyProviders
                ? 'You have verification permission to mark onboarded specialists as Verified.'
                : 'You can add providers as pending verification. Verification requires marketplace.providers.verify permission.'}
            </p>
            <button
              type="button"
              onClick={() => setShowNewPro((p) => !p)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#0D1C33] text-white text-xs font-semibold hover:bg-[#1E4E8C] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add Real Provider
            </button>
          </div>

          {showNewPro && (
            <form onSubmit={handleCreateProvider} className="bg-white border border-[#E5E0D6] rounded-lg p-5 grid grid-cols-1 md:grid-cols-2 gap-3">
              <input required value={proName} onChange={(e) => setProName(e.target.value)} placeholder="Full name" className={inputCls} />
              <input value={proBiz} onChange={(e) => setProBiz(e.target.value)} placeholder="Firm / Business name (optional)" className={inputCls} />
              <select value={proType} onChange={(e) => setProType(e.target.value)} className={inputCls}>
                <option value="employee">BusinessHub Staff (Employee)</option>
                <option value="contractor">Contracted Specialist</option>
                <option value="independent_pro">Independent Professional</option>
                <option value="referral_partner">Referral Partner</option>
              </select>
              <select value={proCat} onChange={(e) => setProCat(e.target.value)} className={inputCls}>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.shortName}</option>
                ))}
              </select>
              <input required value={proSpecialty} onChange={(e) => setProSpecialty(e.target.value)} placeholder="Specialty (e.g., CPA Tax Returns & Audits)" className={inputCls} />
              <input value={proLicense} onChange={(e) => setProLicense(e.target.value)} placeholder="License / Registration Ref (optional)" className={inputCls} />
              <input value={proQual} onChange={(e) => setProQual(e.target.value)} placeholder="Qualifications (e.g., ICPAK Member)" className={inputCls} />
              <input value={proCounties} onChange={(e) => setProCounties(e.target.value)} placeholder="Counties served (comma-separated slugs, or 'all')" className={inputCls} />
              <input value={proPricing} onChange={(e) => setProPricing(e.target.value)} placeholder="Pricing note (e.g., From KES 5,000)" className={`${inputCls} md:col-span-2`} />
              <div className="md:col-span-2 flex gap-2">
                <button type="submit" disabled={busy} className="px-4 py-2 rounded-md bg-[#0D1C33] text-white text-xs font-semibold cursor-pointer">Save Provider (Pending Verification)</button>
                <button type="button" onClick={() => setShowNewPro(false)} className="px-4 py-2 rounded-md border border-[#D4CDC0] text-xs font-semibold cursor-pointer">Cancel</button>
              </div>
            </form>
          )}

          <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6]">
            {providers.length === 0 ? (
              <p className="p-8 text-sm text-[#667080] text-center">
                No service providers onboarded yet. Only real verified professionals should be added here.
              </p>
            ) : (
              providers.map((p) => (
                <div key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
                  <div className="space-y-0.5">
                    <p className="font-display text-sm font-bold text-[#0D1C33]">
                      {p.fullName} {p.businessName ? `· ${p.businessName}` : ''}
                    </p>
                    <p className="text-[#435061]">
                      <span className="font-mono text-[10px] mr-2">{p.providerRef}</span>
                      {formatProviderType(p.providerType)} · {p.specialty}
                    </p>
                    {p.licenseReference && <p className="text-[11px] text-[#667080]">License Ref: {p.licenseReference}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    {canVerifyProviders && p.verificationStatus !== 'verified' && (
                      <button
                        type="button"
                        onClick={() => void handleUpdateProvider(p.id, { verificationStatus: 'verified' })}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-emerald-700 text-white font-semibold cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        Verify
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleUpdateProvider(p.id, { isPublic: !p.isPublic })}
                      className={`font-semibold cursor-pointer ${p.isPublic ? 'text-[#1E4E8C]' : 'text-[#667080]'}`}
                    >
                      {p.isPublic ? 'Public' : 'Hidden'}
                    </button>
                    {canVerifyProviders && p.verificationStatus !== 'suspended' && (
                      <button
                        type="button"
                        onClick={() => void handleUpdateProvider(p.id, { verificationStatus: 'suspended' })}
                        className="font-semibold text-red-600 cursor-pointer"
                      >
                        Suspend
                      </button>
                    )}
                    <span className="uppercase font-semibold text-[10px] text-[#667080]">{p.verificationStatus}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* REQUESTS */}
      {subTab === 'requests' && (
        <div className="bg-white border border-[#E5E0D6] rounded-lg divide-y divide-[#EFECE6]">
          {requests.length === 0 ? (
            <p className="p-8 text-sm text-[#667080] text-center">No customer marketplace requests submitted yet.</p>
          ) : (
            requests.map((req) => (
              <div key={req.id} className="p-5 space-y-3 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-[11px] font-bold text-[#1E4E8C]">{req.requestRef}</p>
                    <h3 className="font-display text-sm font-bold text-[#0D1C33] mt-0.5">{req.serviceTitle}</h3>
                    <p className="text-[#435061] mt-0.5">
                      {req.customerName} · {req.customerEmail}
                      {req.customerPhone ? ` · ${req.customerPhone}` : ''}
                      {req.countySlug ? ` · County: ${req.countySlug}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Request status"
                      value={req.status}
                      onChange={(e) => void handleUpdateRequest(req.id, { status: e.target.value })}
                      className="rounded border border-[#D4CDC0] px-2 py-1 text-xs bg-white"
                    >
                      {['new', 'under_review', 'quoted', 'assigned', 'in_progress', 'completed', 'cancelled'].map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                    <select
                      aria-label="Assign provider"
                      value={req.providerId ? String(req.providerId) : ''}
                      onChange={(e) => void handleUpdateRequest(req.id, { providerId: e.target.value || null })}
                      className="rounded border border-[#D4CDC0] px-2 py-1 text-xs bg-white"
                    >
                      <option value="">Unassigned</option>
                      {providers.map((p) => (
                        <option key={p.id} value={String(p.id)}>{p.fullName}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="text-[#364354] bg-[#FAF9F6] border border-slate-100 rounded p-3 leading-relaxed">
                  {req.description}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span>
                    CRM Lead ID: {req.linkedCrmLeadId ?? '—'} · Portal SR ID: {req.linkedServiceRequestId ?? 'Guest'}
                  </span>
                  <span className="tabular-nums">{new Date(req.createdAt).toLocaleString()}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
