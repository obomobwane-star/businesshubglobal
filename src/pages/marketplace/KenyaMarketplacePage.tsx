import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Search,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  applyPageSeo,
  formatDeliveryType,
  formatServiceFee,
  getCategoryIcon,
  SECTOR_GROUPS,
  type MarketplaceCategory,
  type MarketplaceService,
} from './marketplaceShared';

interface KenyaMarketplacePageProps {
  onNavigate: (path: string) => void;
  initialCategory?: string;
}

interface AiDiscoveryResult {
  aiMode: 'gemini_live' | 'catalog_match_only';
  modelUsed?: string;
  configured: boolean;
  note?: string;
  summary: string;
  recommendedServices: Array<{
    slug: string;
    title: string;
    categorySlug: string;
    summary: string;
    deliveryType: string;
    requiresLicense: boolean;
    officialLinks: Array<{ label: string; url: string }>;
  }>;
  checklist: string[];
  followUpQuestions: string[];
  routingSuggestion: string;
  safetyNotice: string;
}

export function KenyaMarketplacePage({ onNavigate, initialCategory }: KenyaMarketplacePageProps) {
  const [categories, setCategories] = useState<MarketplaceCategory[]>([]);
  const [services, setServices] = useState<MarketplaceService[]>([]);
  const [stats, setStats] = useState<{
    categories: number;
    services: number;
    counties: number;
    verifiedProviders: number;
  }>({ categories: 0, services: 0, counties: 47, verifiedProviders: 0 });
  const [aiConfigured, setAiConfigured] = useState<boolean>(false);

  const [sector, setSector] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory || '');
  const [searchQuery, setSearchQuery] = useState('');
  const [deliveryFilter, setDeliveryFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // AI Service Discovery Assistant state
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiResult, setAiResult] = useState<AiDiscoveryResult | null>(null);

  useEffect(() => {
    return applyPageSeo({
      title: 'Kenya Online Applications & Digital Services Marketplace | BusinessHub Global',
      description:
        'Explore verified Kenyan online application assistance across eCitizen, KRA iTax, BRS, AGPO, KUCCPS, HELB, NTSA, Ardhisasa, SHA, NSSF, M-Pesa Daraja, and all 47 counties.',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'BusinessHub Global Kenya Services Marketplace',
        description:
          'Verified official-link-backed digital assistance and professional services directory across Kenya.',
        areaServed: 'Kenya',
      },
    });
  }, []);

  useEffect(() => {
    if (initialCategory !== undefined) {
      setSelectedCategory(initialCategory || '');
    }
  }, [initialCategory]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([
      fetch('/api/marketplace/overview').then((r) => r.json()),
      fetch('/api/marketplace/categories').then((r) => r.json()),
      fetch('/api/marketplace/services').then((r) => r.json()),
    ])
      .then(([ov, catRes, svcRes]) => {
        if (!active) return;
        if (ov?.stats) setStats(ov.stats);
        setAiConfigured(Boolean(ov?.aiAssistantConfigured));
        setCategories(Array.isArray(catRes?.categories) ? catRes.categories : []);
        setServices(Array.isArray(svcRes?.services) ? svcRes.services : []);
      })
      .catch(() => {
        if (!active) return;
        setError('Unable to load the Kenya marketplace catalog right now. Please refresh.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const visibleCategories = useMemo(() => {
    if (sector === 'all') return categories;
    return categories.filter((c) => c.sectorGroup === sector);
  }, [categories, sector]);

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return services.filter((s) => {
      if (selectedCategory && s.categorySlug !== selectedCategory) return false;
      if (deliveryFilter && s.deliveryType !== deliveryFilter) return false;
      if (sector !== 'all' && !selectedCategory) {
        const cat = categories.find((c) => c.slug === s.categorySlug);
        if (cat && cat.sectorGroup !== sector) return false;
      }
      if (!q) return true;
      const haystack = `${s.title} ${s.subcategory} ${s.summary} ${s.keywords.join(' ')}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [services, selectedCategory, deliveryFilter, searchQuery, sector, categories]);

  const selectedCategoryObj = categories.find((c) => c.slug === selectedCategory);

  async function handleAiDiscover(e: FormEvent) {
    e.preventDefault();
    const trimmed = aiPrompt.trim();
    if (trimmed.length < 3) {
      setAiError('Describe what you need help with (e.g., "apply for a Kenyan passport" or "file KRA nil returns").');
      return;
    }
    setAiLoading(true);
    setAiError('');
    try {
      const res = await fetch('/api/marketplace/ai-discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data?.error || 'Could not process your search.');
        return;
      }
      setAiResult(data as AiDiscoveryResult);
    } catch {
      setAiError('Connection error while querying the service assistant.');
    } finally {
      setAiLoading(false);
    }
  }

  const quickExamples = [
    'Register a limited company in Kenya',
    'Apply for Police Clearance (Good Conduct)',
    'Integrate M-Pesa STK Push Daraja API',
    'Check KUCCPS placement and apply HELB',
  ];

  return (
    <div className="bg-white">
      {/* HERO */}
      <section className="bg-[#07111F] text-white border-b border-white/10">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-7 space-y-6">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B89352]">
                Kenya Digital Applications &amp; Professional Services
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08]">
                Every essential Kenyan online service, organized and verified.
              </h1>
              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
                Navigate eCitizen, KRA iTax, BRS, AGPO tenders, KUCCPS/HELB, NTSA, Ardhisasa, SHA/NSSF, M-Pesa Daraja, and all 47 counties with official portal links, document checklists, and transparent guided assistance.
              </p>

              {/* Search Bar */}
              <div className="flex flex-col sm:flex-row gap-3 max-w-2xl">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search passport, KRA PIN, Good Conduct, AGPO, Till number..."
                    className="w-full pl-10 pr-4 py-3 rounded-md bg-white text-[#0D1726] placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-[#B89352]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('/kenya/counties')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md border border-white/25 text-sm font-semibold text-white hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <MapPin className="w-4 h-4 text-[#B89352]" aria-hidden="true" />
                  47 Counties
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/kenya/providers')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md border border-white/25 text-sm font-semibold text-white hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Users className="w-4 h-4 text-[#B89352]" aria-hidden="true" />
                  Professionals
                </button>
              </div>

              {/* Clean Stats Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-4 border-t border-white/10 max-w-2xl">
                <div>
                  <p className="font-display text-2xl font-bold text-white tabular-nums">{stats.categories || 23}</p>
                  <p className="text-xs text-slate-400 mt-0.5">Service Categories</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-bold text-white tabular-nums">{stats.services || 57}</p>
                  <p className="text-xs text-slate-400 mt-0.5">Verified Services</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-bold text-white tabular-nums">{stats.counties || 47}</p>
                  <p className="text-xs text-slate-400 mt-0.5">Kenyan Counties</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-bold text-[#B89352] tabular-nums">{stats.verifiedProviders}</p>
                  <p className="text-xs text-slate-400 mt-0.5">Verified Providers</p>
                </div>
              </div>
            </div>

            {/* Right: AI Service Discovery Assistant */}
            <div className="lg:col-span-5 bg-[#0D1C33] border border-white/15 rounded-lg p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#B89352]" aria-hidden="true" />
                    Service Discovery Assistant
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    {aiConfigured
                      ? 'Powered by live server-side Gemini grounded strictly on our verified catalog.'
                      : 'Matches real catalog services instantly from PostgreSQL (live Gemini activates once GEMINI_API_KEY is set).'}
                  </p>
                </div>
              </div>

              <form onSubmit={handleAiDiscover} className="space-y-3">
                <textarea
                  rows={3}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Describe what you need done (e.g., I want to register a business name and open a Till number)..."
                  className="w-full rounded-md bg-[#07111F] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-[#667080] focus:outline-none focus:border-[#B89352]"
                />
                {aiError && <p className="text-xs text-red-300">{aiError}</p>}
                <button
                  type="submit"
                  disabled={aiLoading}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#B89352] text-[#07111F] text-sm font-semibold hover:bg-[#CAA86A] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {aiLoading ? 'Matching Services...' : 'Find the Right Service'}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {quickExamples.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => setAiPrompt(ex)}
                    className="text-[11px] px-2.5 py-1 rounded border border-white/15 text-slate-300 hover:border-[#B89352] hover:text-white transition-colors cursor-pointer"
                  >
                    {ex}
                  </button>
                ))}
              </div>

              <p className="text-[11px] text-slate-400 border-t border-white/10 pt-3">
                Safety rule: Never enter eCitizen, iTax, M-Pesa, bank passwords, PINs, or OTP codes.
              </p>
            </div>
          </div>

          {/* AI Result Drawer inside dark hero */}
          {aiResult && (
            <div className="mt-8 bg-white text-[#0D1726] rounded-lg border border-[#E5E0D6] p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#1E4E8C]">
                    <span>
                      {aiResult.aiMode === 'gemini_live'
                        ? `Live AI Match (${aiResult.modelUsed || 'Gemini'})`
                        : 'Catalog Keyword Match'}
                    </span>
                  </div>
                  <p className="text-sm sm:text-base font-medium text-[#0D1C33]">{aiResult.summary}</p>
                  {aiResult.note && <p className="text-xs text-amber-700">{aiResult.note}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => setAiResult(null)}
                  className="text-xs font-semibold text-[#667080] hover:text-[#0D1726] cursor-pointer"
                >
                  Clear
                </button>
              </div>

              {aiResult.recommendedServices.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {aiResult.recommendedServices.map((rec) => (
                    <button
                      key={rec.slug}
                      type="button"
                      onClick={() => onNavigate(`/kenya/service/${rec.slug}`)}
                      className="text-left p-4 rounded-md border border-[#E5E0D6] hover:border-[#1E4E8C] transition-colors flex flex-col justify-between gap-2 cursor-pointer"
                    >
                      <div>
                        <p className="text-[11px] font-semibold text-[#1E4E8C] uppercase tracking-wide">
                          {formatDeliveryType(rec.deliveryType)}
                        </p>
                        <h3 className="font-display text-sm font-bold text-[#0D1C33] mt-1">{rec.title}</h3>
                        <p className="text-xs text-[#435061] mt-1 line-clamp-2">{rec.summary}</p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D1C33]">
                        Open service guide <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-[#435061] pt-2 border-t border-slate-100">
                <div>
                  <p className="font-semibold text-[#0D1C33] mb-2">Typical Preparation Checklist</p>
                  <ul className="space-y-1.5">
                    {aiResult.checklist.map((item, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#1E4E8C] shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-2">
                  <p className="font-semibold text-[#0D1C33]">Routing &amp; Next Questions</p>
                  <p>{aiResult.routingSuggestion}</p>
                  {aiResult.followUpQuestions.length > 0 && (
                    <ul className="list-disc list-inside space-y-1 text-[#667080]">
                      {aiResult.followUpQuestions.map((q, i) => (
                        <li key={i}>{q}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* COMPLIANCE & HONESTY STRIP */}
      <section className="bg-[#FAF9F6] border-b border-[#E5E0D6]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-[#364354]">
          <div className="flex items-start sm:items-center gap-2.5 max-w-4xl">
            <ShieldAlert className="w-4 h-4 text-[#B89352] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <span>
              <strong>Independent Assistance Platform:</strong> BusinessHub Global is not a government agency. Official statutory fees are paid directly by clients on official <code className="font-mono text-[#0D1C33]">.go.ke</code> portals, separate from assistance fees. We never store passwords or OTPs and cannot guarantee government approvals.
            </span>
          </div>
          <a
            href="https://www.ecitizen.go.ke"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[#1E4E8C] hover:underline whitespace-nowrap"
          >
            Official eCitizen Portal <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        </div>
      </section>

      {/* MAIN CONTENT */}
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-12 space-y-14">
        {error && (
          <div className="p-4 rounded-md border border-red-200 bg-red-50 text-sm text-red-700">{error}</div>
        )}

        {/* SECTOR TABS + 23 CATEGORIES */}
        <section className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#0D1C33]">Browse by Category</h2>
              <p className="text-sm text-[#435061] mt-1">
                23 structured service divisions covering citizen portals, tax, business, education, property, fintech, and AI.
              </p>
            </div>
            {selectedCategory && (
              <button
                type="button"
                onClick={() => setSelectedCategory('')}
                className="text-sm font-semibold text-[#1E4E8C] hover:underline cursor-pointer self-start md:self-auto"
              >
                Show all categories
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2 border-b border-[#E5E0D6] pb-3">
            {SECTOR_GROUPS.map((g) => {
              const active = sector === g.key;
              return (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => {
                    setSector(g.key);
                    setSelectedCategory('');
                  }}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0D1C33] text-white'
                      : 'bg-[#F2EFE9] text-[#364354] hover:bg-slate-200'
                  }`}
                >
                  {g.label}
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div key={idx} className="h-28 rounded-lg border border-[#E5E0D6] bg-[#FAF9F6] animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {visibleCategories.map((cat) => {
                const Icon = getCategoryIcon(cat.iconKey);
                const active = selectedCategory === cat.slug;
                return (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(active ? '' : cat.slug);
                      const el = document.getElementById('kenya-service-results');
                      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className={`text-left p-5 rounded-lg border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                      active
                        ? 'border-[#1E4E8C] bg-blue-50/40'
                        : 'border-[#E5E0D6] bg-white hover:border-[#0D1C33]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Icon
                        className={`w-5 h-5 shrink-0 ${active ? 'text-[#1E4E8C]' : 'text-[#0D1C33]'}`}
                        aria-hidden="true"
                      />
                      <span className="font-mono text-xs text-[#667080] tabular-nums">
                        {cat.serviceCount ?? 0} services
                      </span>
                    </div>
                    <div>
                      <h3 className="font-display text-sm font-bold text-[#0D1C33]">{cat.shortName}</h3>
                      <p className="text-xs text-[#435061] mt-1 line-clamp-2">{cat.description}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* FILTERED SERVICES CATALOG */}
        <section id="kenya-service-results" className="space-y-6 pt-4 border-t border-[#E5E0D6]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#0D1C33]">
                {selectedCategoryObj ? selectedCategoryObj.name : 'All Verified Services'}
              </h2>
              <p className="text-sm text-[#435061] mt-1 tabular-nums">
                Showing {filteredServices.length} service{filteredServices.length === 1 ? '' : 's'} backed by official portal links.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <select
                aria-label="Filter by delivery type"
                value={deliveryFilter}
                onChange={(e) => setDeliveryFilter(e.target.value)}
                className="rounded-md border border-[#D4CDC0] px-3 py-2 text-xs font-medium text-[#364354] bg-white"
              >
                <option value="">All delivery types</option>
                <option value="administrative_guidance">Guided Assistance</option>
                <option value="done_for_you">Done-For-You Prep</option>
                <option value="licensed_professional_required">Licensed Specialist Required</option>
                <option value="referral_only">Referral Network</option>
              </select>
              {(selectedCategory || searchQuery || deliveryFilter || sector !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('');
                    setSearchQuery('');
                    setDeliveryFilter('');
                    setSector('all');
                  }}
                  className="text-xs font-semibold text-[#435061] hover:text-[#0D1C33] cursor-pointer"
                >
                  Reset filters
                </button>
              )}
            </div>
          </div>

          {!loading && filteredServices.length === 0 ? (
            <div className="p-10 rounded-lg border border-[#E5E0D6] bg-[#FAF9F6] text-center space-y-3">
              <p className="font-display text-base font-bold text-[#0D1C33]">No matching services found</p>
              <p className="text-sm text-[#435061] max-w-md mx-auto">
                Try broadening your search terms or request custom assistance for your specific Kenyan online application.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/quote')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#0D1C33] text-white text-sm font-semibold hover:bg-[#1E4E8C] cursor-pointer"
              >
                Request Custom Service
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredServices.map((svc) => (
                <article
                  key={svc.slug}
                  className="rounded-lg border border-[#E5E0D6] bg-white p-6 flex flex-col justify-between gap-5 hover:border-[#0D1C33] transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wide">
                      <span className="text-[#1E4E8C]">{svc.subcategory || formatDeliveryType(svc.deliveryType)}</span>
                      {svc.requiresLicense && (
                        <span className="text-amber-700">Licensed Pro</span>
                      )}
                    </div>
                    <h3 className="font-display text-base font-bold text-[#0D1C33] leading-snug">
                      {svc.title}
                    </h3>
                    <p className="text-sm text-[#435061] leading-relaxed line-clamp-3">{svc.summary}</p>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[10px] uppercase tracking-wide text-slate-400">Fee Model</p>
                      <p className="text-xs font-semibold text-[#0D1C33] tabular-nums">{formatServiceFee(svc)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate(`/kenya/service/${svc.slug}`)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E4E8C] hover:text-[#0D1C33] cursor-pointer"
                    >
                      View Guide &amp; Request
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* NATIONWIDE & PROVIDER CALLOUT */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-[#E5E0D6]">
          <div className="rounded-lg bg-[#07111F] text-white p-8 space-y-4">
            <MapPin className="w-6 h-6 text-[#B89352]" aria-hidden="true" />
            <h3 className="font-display text-xl font-bold">All 47 Kenyan Counties</h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              Browse county-level Single Business Permits, land rates, bursaries, and procurement checklists with honest online-readiness notes from 001 Mombasa to 047 Nairobi.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/kenya/counties')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#B89352] hover:text-[#CAA86A] cursor-pointer"
            >
              Open 47-County Directory <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <div className="rounded-lg border border-[#E5E0D6] bg-[#FAF9F6] p-8 space-y-4">
            <Users className="w-6 h-6 text-[#1E4E8C]" aria-hidden="true" />
            <h3 className="font-display text-xl font-bold text-[#0D1C33]">Verified Service Providers</h3>
            <p className="text-sm text-[#435061] leading-relaxed">
              Connect with vetted accountants, advocates, EIA experts, web engineers, academic editors, and digital specialists — clearly distinguishing BusinessHub staff, contractors, and referral partners.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/kenya/providers')}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#1E4E8C] hover:text-[#0D1C33] cursor-pointer"
            >
              Browse Professional Directory <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
