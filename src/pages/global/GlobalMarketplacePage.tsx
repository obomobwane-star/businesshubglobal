import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Globe,
  MapPin,
  Search,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  applyIntlSeo,
  CUSTOMER_TYPE_OPTIONS,
  formatAvailability,
  formatIntlDelivery,
  formatIntlPricing,
  getIntlCategoryIcon,
  REGION_GROUP_TABS,
  type IntlCategory,
  type IntlCountry,
  type IntlPackage,
  type IntlService,
} from './intlShared';

interface GlobalMarketplacePageProps {
  onNavigate: (path: string) => void;
  showAllCountriesDefault?: boolean;
}

interface AiMatchResponse {
  aiMode: 'gemini_live' | 'catalog_match_only';
  modelUsed?: string;
  detectedCountry: {
    slug: string;
    name: string;
    currency: string;
    officialPortalLabel: string;
    officialPortalUrl: string;
    availabilityStatus: string;
  } | null;
  summary: string;
  note?: string;
  recommendedServices: Array<{
    slug: string;
    title: string;
    summary: string;
    deliveryType: string;
    requiresLicense: boolean;
  }>;
  checklist: string[];
  followUpQuestions: string[];
  regulatedNote?: string;
  safetyNotice: string;
}

export function GlobalMarketplacePage({
  onNavigate,
  showAllCountriesDefault = false,
}: GlobalMarketplacePageProps) {
  const [stats, setStats] = useState({
    totalCountries: 0,
    availableCountries: 0,
    partialCountries: 0,
    categories: 14,
    services: 0,
    packages: 0,
    verifiedSources: 0,
    verifiedProviders: 0,
  });
  const [aiConfigured, setAiConfigured] = useState(false);
  const [countries, setCountries] = useState<IntlCountry[]>([]);
  const [categories, setCategories] = useState<IntlCategory[]>([]);
  const [services, setServices] = useState<IntlService[]>([]);
  const [packages, setPackages] = useState<IntlPackage[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [regionTab, setRegionTab] = useState<string>(showAllCountriesDefault ? 'all' : 'priority');
  const [countrySearch, setCountrySearch] = useState('');
  const [selectedCountry, setSelectedCountry] = useState<string>('worldwide');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [customerType, setCustomerType] = useState<string>('');
  const [deliveryFilter, setDeliveryFilter] = useState<string>('');
  const [serviceSearch, setServiceSearch] = useState('');

  // AI Matcher
  const [aiQuery, setAiQuery] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiErr, setAiErr] = useState('');
  const [aiResult, setAiResult] = useState<AiMatchResponse | null>(null);

  useEffect(() => {
    return applyIntlSeo({
      title: 'International Digital & Online Application Services | BusinessHub Global',
      description:
        'Country-aware online administration, business formation prep, immigration checklists, university support, digital marketing, and virtual assistance across 69+ markets.',
      canonicalPath: '/global',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'BusinessHub Global International Services Marketplace',
        description:
          'Country-aware online tasks, documentation preparation, digital growth, and licensed professional referrals.',
      },
    });
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      fetch('/api/intl/overview').then((r) => r.json()),
      fetch('/api/intl/countries').then((r) => r.json()),
      fetch('/api/intl/categories').then((r) => r.json()),
      fetch('/api/intl/services').then((r) => r.json()),
      fetch('/api/intl/packages').then((r) => r.json()),
    ])
      .then(([ov, cntRes, catRes, svcRes, pkgRes]) => {
        if (!active) return;
        if (ov?.stats) setStats(ov.stats);
        setAiConfigured(Boolean(ov?.aiConfigured));
        setCountries(Array.isArray(cntRes?.countries) ? cntRes.countries : []);
        setCategories(Array.isArray(catRes?.categories) ? catRes.categories : []);
        setServices(Array.isArray(svcRes?.services) ? svcRes.services : []);
        setPackages(Array.isArray(pkgRes?.packages) ? pkgRes.packages : []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const visibleCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    return countries.filter((c) => {
      if (regionTab !== 'all' && c.regionGroup !== regionTab && !(regionTab === 'priority' && c.isPriority)) {
        return false;
      }
      if (!q) return true;
      return `${c.name} ${c.isoCode} ${c.subregion}`.toLowerCase().includes(q);
    });
  }, [countries, regionTab, countrySearch]);

  const filteredServices = useMemo(() => {
    const q = serviceSearch.trim().toLowerCase();
    return services.filter((s) => {
      if (selectedCategory && s.categorySlug !== selectedCategory) return false;
      if (customerType && !s.customerTypes.includes(customerType)) return false;
      if (deliveryFilter && s.deliveryType !== deliveryFilter) return false;
      if (!q) return true;
      return `${s.title} ${s.summary} ${s.subcategory} ${s.keywords.join(' ')}`.toLowerCase().includes(q);
    });
  }, [services, selectedCategory, customerType, deliveryFilter, serviceSearch]);

  async function handleAiMatch(e: FormEvent) {
    e.preventDefault();
    if (aiQuery.trim().length < 4) {
      setAiErr('Describe what you need help with (e.g., "register a company in the UK").');
      return;
    }
    setAiBusy(true);
    setAiErr('');
    try {
      const res = await fetch('/api/intl/ai-match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: aiQuery.trim(),
          countrySlug: selectedCountry !== 'worldwide' ? selectedCountry : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiErr(data?.error || 'Could not match services.');
        return;
      }
      setAiResult(data as AiMatchResponse);
    } catch {
      setAiErr('Network error while contacting the service matcher.');
    } finally {
      setAiBusy(false);
    }
  }

  const examples = [
    'Help me register a company in the UK',
    'Organize documents for an Australian visa',
    'Apply to a university in Canada',
    'Find a tax professional in the USA',
  ];

  return (
    <div className="bg-white">
      {/* DARK HERO */}
      <section className="bg-[#07111F] text-white border-b border-white/10">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-7 space-y-6">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B89352]">
                Worldwide Expansion · Country-Aware Digital Marketplace
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08]">
                Qualified online help across 69+ global markets.
              </h1>
              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
                Navigate government portals, business formation, immigration checklists, university admissions, careers, digital marketing, virtual assistance, and localization — clearly labeled by verified country availability.
              </p>

              {/* Quick country jump + search */}
              <div className="flex flex-col sm:flex-row gap-3 max-w-2xl">
                <select
                  aria-label="Choose country"
                  value={selectedCountry}
                  onChange={(e) => setSelectedCountry(e.target.value)}
                  className="rounded-md bg-white text-[#0D1726] px-3.5 py-3 text-sm font-medium sm:w-56"
                >
                  <option value="worldwide">Worldwide (Remote)</option>
                  {countries
                    .filter((c) => c.slug !== 'worldwide')
                    .map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name} ({c.defaultCurrency})
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  onClick={() => onNavigate(`/global/${selectedCountry}`)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-[#B89352] text-[#07111F] text-sm font-semibold hover:bg-[#CAA86A] cursor-pointer whitespace-nowrap"
                >
                  Open Country Page
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/kenya')}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md border border-white/25 text-sm font-semibold text-white hover:bg-white/10 cursor-pointer whitespace-nowrap"
                >
                  <MapPin className="w-4 h-4 text-[#B89352]" aria-hidden="true" />
                  Kenya Hub
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-4 border-t border-white/10 max-w-2xl">
                <div>
                  <p className="font-display text-2xl font-bold tabular-nums">{stats.totalCountries}</p>
                  <p className="text-xs text-slate-400 mt-0.5">Markets Listed</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-bold text-[#B89352] tabular-nums">
                    {stats.availableCountries + stats.partialCountries}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">Verified Active/Partial</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-bold tabular-nums">{stats.categories}</p>
                  <p className="text-xs text-slate-400 mt-0.5">Categories (A–N)</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-bold tabular-nums">{stats.verifiedSources}</p>
                  <p className="text-xs text-slate-400 mt-0.5">Official Portal Sources</p>
                </div>
              </div>
            </div>

            {/* Right: AI Service Matching Assistant */}
            <div className="lg:col-span-5 bg-[#0D1C33] border border-white/15 rounded-lg p-6 space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#B89352]" aria-hidden="true" />
                  AI International Service Matcher
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  {aiConfigured
                    ? 'Powered by live server-side Gemini grounded strictly on our verified global catalog & official links.'
                    : 'Matches verified database records directly (live Gemini activates with GEMINI_API_KEY).'}
                </p>
              </div>
              <form onSubmit={handleAiMatch} className="space-y-3">
                <textarea
                  rows={3}
                  value={aiQuery}
                  onChange={(e) => setAiQuery(e.target.value)}
                  placeholder="Tell us the country and task (e.g., I need help organizing my Australian visa documents)..."
                  className="w-full rounded-md bg-[#07111F] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-[#667080] focus:outline-none focus:border-[#B89352]"
                />
                {aiErr && <p className="text-xs text-red-300">{aiErr}</p>}
                <button
                  type="submit"
                  disabled={aiBusy}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#B89352] text-[#07111F] text-sm font-semibold hover:bg-[#CAA86A] disabled:opacity-60 cursor-pointer"
                >
                  {aiBusy ? 'Matching...' : 'Match Services & Country Guide'}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </form>
              <div className="flex flex-wrap gap-1.5">
                {examples.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => setAiQuery(ex)}
                    className="text-[11px] px-2.5 py-1 rounded border border-white/15 text-slate-300 hover:border-[#B89352] hover:text-white cursor-pointer"
                  >
                    {ex}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-400 border-t border-white/10 pt-3">
                Never enter passwords, MFA codes, SSNs, or card details. Not legal, tax, or immigration advice.
              </p>
            </div>
          </div>

          {aiResult && (
            <div className="mt-8 bg-white text-[#0D1726] rounded-lg border border-[#E5E0D6] p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#1E4E8C]">
                    {aiResult.aiMode === 'gemini_live'
                      ? `Live AI Match (${aiResult.modelUsed || 'Gemini'})`
                      : 'Catalog Keyword Match'}
                    {aiResult.detectedCountry ? ` · Detected: ${aiResult.detectedCountry.name}` : ''}
                  </p>
                  <p className="text-sm sm:text-base font-medium text-[#0D1C33]">{aiResult.summary}</p>
                  {aiResult.note && <p className="text-xs text-amber-700">{aiResult.note}</p>}
                  {aiResult.regulatedNote && <p className="text-xs text-amber-800">{aiResult.regulatedNote}</p>}
                </div>
                <div className="flex items-center gap-3">
                  {aiResult.detectedCountry && (
                    <button
                      type="button"
                      onClick={() => onNavigate(`/global/${aiResult.detectedCountry!.slug}`)}
                      className="text-xs font-semibold text-[#1E4E8C] hover:underline cursor-pointer"
                    >
                      Open {aiResult.detectedCountry.name}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setAiResult(null)}
                    className="text-xs font-semibold text-[#667080] hover:text-[#0D1726] cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {aiResult.recommendedServices.map((rec) => (
                  <button
                    key={rec.slug}
                    type="button"
                    onClick={() =>
                      onNavigate(
                        `/global/service/${rec.slug}${aiResult.detectedCountry ? `?country=${aiResult.detectedCountry.slug}` : ''}`
                      )
                    }
                    className="text-left p-4 rounded-md border border-[#E5E0D6] hover:border-[#1E4E8C] space-y-1.5 cursor-pointer"
                  >
                    <p className="text-[11px] font-semibold uppercase text-[#1E4E8C]">
                      {formatIntlDelivery(rec.deliveryType)}
                    </p>
                    <h3 className="font-display text-sm font-bold text-[#0D1C33]">{rec.title}</h3>
                    <p className="text-xs text-[#435061] line-clamp-2">{rec.summary}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* HONEST AVAILABILITY BANNER */}
      <section className="bg-[#FAF9F6] border-b border-[#E5E0D6]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-[#364354]">
          <div className="flex items-start sm:items-center gap-2.5 max-w-4xl">
            <ShieldAlert className="w-4 h-4 text-[#B89352] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
            <span>
              <strong>Honest Availability &amp; Licensing:</strong> Every market clearly displays whether services are <em>Available</em>, <em>Partial / Remote</em>, or <em>Awaiting Verification</em>. Regulated immigration, legal, tax, and medical advice requires appropriately licensed professionals.
            </span>
          </div>
          <a href="/sitemap.xml" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-[#1E4E8C] hover:underline">
            XML Sitemap <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        </div>
      </section>

      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-12 space-y-14">
        {/* COUNTRIES DIRECTORY */}
        <section className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#0D1C33]">Explore Markets &amp; Country Guides</h2>
              <p className="text-sm text-[#435061] mt-1">
                Priority markets, Europe, Asia, Africa, and Latin America — configurable from the Admin Console.
              </p>
            </div>
            <div className="relative w-full md:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={countrySearch}
                onChange={(e) => setCountrySearch(e.target.value)}
                placeholder="Search country..."
                className="w-full pl-9 pr-3 py-2 rounded-md border border-[#D4CDC0] text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 border-b border-[#E5E0D6] pb-3">
            {REGION_GROUP_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setRegionTab(t.key)}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  regionTab === t.key ? 'bg-[#0D1C33] text-white' : 'bg-[#F2EFE9] text-[#364354] hover:bg-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-24 rounded-lg border border-[#E5E0D6] bg-[#FAF9F6] animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {visibleCountries.map((cnt) => {
                const avail = formatAvailability(cnt.availabilityStatus);
                return (
                  <button
                    key={cnt.slug}
                    type="button"
                    onClick={() => onNavigate(cnt.slug === 'kenya' ? '/kenya' : `/global/${cnt.slug}`)}
                    className="text-left p-5 rounded-lg border border-[#E5E0D6] hover:border-[#1E4E8C] transition-colors space-y-2 cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span className="font-mono text-[#667080]">{cnt.isoCode} · {cnt.defaultCurrency}</span>
                      <span className={avail.cls}>{avail.label}</span>
                    </div>
                    <h3 className="font-display text-base font-bold text-[#0D1C33] flex items-center gap-1.5">
                      <Globe className="w-4 h-4 text-[#1E4E8C] shrink-0" aria-hidden="true" />
                      <span className="truncate">{cnt.name}</span>
                    </h3>
                    <p className="text-xs text-[#667080] truncate">{cnt.officialPortalLabel || cnt.subregion}</p>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* 14 CATEGORIES A-N */}
        <section className="space-y-6 pt-6 border-t border-[#E5E0D6]">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#0D1C33]">14 International Service Categories (A–N)</h2>
              <p className="text-sm text-[#435061] mt-1">Click any category to filter the global service catalog below.</p>
            </div>
            {selectedCategory && (
              <button
                type="button"
                onClick={() => setSelectedCategory('')}
                className="text-xs font-semibold text-[#1E4E8C] hover:underline cursor-pointer"
              >
                Clear category
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {categories.map((cat) => {
              const Icon = getIntlCategoryIcon(cat.iconKey);
              const active = selectedCategory === cat.slug;
              return (
                <button
                  key={cat.slug}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(active ? '' : cat.slug);
                    const el = document.getElementById('intl-service-results');
                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className={`text-left p-5 rounded-lg border transition-colors space-y-2.5 cursor-pointer ${
                    active ? 'border-[#1E4E8C] bg-blue-50/40' : 'border-[#E5E0D6] hover:border-[#0D1C33]'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-mono font-bold text-[#1E4E8C]">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                      {cat.code}
                    </span>
                    <span className="text-[#667080] tabular-nums">{cat.serviceCount ?? 0} services</span>
                  </div>
                  <h3 className="font-display text-sm font-bold text-[#0D1C33]">{cat.shortName}</h3>
                  <p className="text-xs text-[#435061] line-clamp-2">{cat.description}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* FILTERABLE GLOBAL SERVICES */}
        <section id="intl-service-results" className="space-y-6 pt-6 border-t border-[#E5E0D6]">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#0D1C33]">Global Service Catalog</h2>
              <p className="text-sm text-[#435061] mt-1 tabular-nums">
                Showing {filteredServices.length} structured services across countries and customer segments.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <input
                type="search"
                value={serviceSearch}
                onChange={(e) => setServiceSearch(e.target.value)}
                placeholder="Search task or service..."
                className="rounded-md border border-[#D4CDC0] px-3 py-2 text-xs bg-white w-48"
              />
              <select
                aria-label="Filter by customer type"
                value={customerType}
                onChange={(e) => setCustomerType(e.target.value)}
                className="rounded-md border border-[#D4CDC0] px-3 py-2 text-xs bg-white"
              >
                {CUSTOMER_TYPE_OPTIONS.map((o) => (
                  <option key={o.key} value={o.key}>{o.label}</option>
                ))}
              </select>
              <select
                aria-label="Filter by delivery mode"
                value={deliveryFilter}
                onChange={(e) => setDeliveryFilter(e.target.value)}
                className="rounded-md border border-[#D4CDC0] px-3 py-2 text-xs bg-white"
              >
                <option value="">All delivery modes</option>
                <option value="administrative_guidance">Guided Assistance</option>
                <option value="document_prep">Document Preparation</option>
                <option value="licensed_professional_required">Licensed Specialist Required</option>
                <option value="translation">Translation &amp; Localization</option>
                <option value="referral_only">Referral Network</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredServices.map((svc) => (
              <article
                key={svc.slug}
                className="rounded-lg border border-[#E5E0D6] bg-white p-6 flex flex-col justify-between gap-5 hover:border-[#0D1C33] transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide">
                    <span className="text-[#1E4E8C]">{formatIntlDelivery(svc.deliveryType)}</span>
                    {svc.requiresLicense && <span className="text-amber-700">Regulated</span>}
                  </div>
                  <h3 className="font-display text-base font-bold text-[#0D1C33] leading-snug">{svc.title}</h3>
                  <p className="text-sm text-[#435061] line-clamp-3">{svc.summary}</p>
                </div>
                <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#364354]">{formatIntlPricing(svc.pricingModel)}</span>
                  <button
                    type="button"
                    onClick={() => onNavigate(`/global/service/${svc.slug}`)}
                    className="inline-flex items-center gap-1 font-semibold text-[#1E4E8C] hover:text-[#0D1C33] cursor-pointer"
                  >
                    View Guide <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* COMMERCIAL PACKAGES */}
        {packages.length > 0 && (
          <section className="space-y-6 pt-6 border-t border-[#E5E0D6]">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#0D1C33]">Flexible International Packages</h2>
              <p className="text-sm text-[#435061] mt-1">
                Scoped transparently in your preferred currency before work starts — official statutory fees always remain separate.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {packages.map((pkg) => (
                <div key={pkg.slug} className="rounded-lg border border-[#E5E0D6] bg-[#FAF9F6] p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#B89352]">
                      {formatIntlPricing(pkg.pricingModel)}
                    </p>
                    <h3 className="font-display text-lg font-bold text-[#0D1C33]">{pkg.name}</h3>
                    <p className="text-xs text-[#435061] leading-relaxed">{pkg.summary}</p>
                    <ul className="space-y-1.5 pt-2 text-xs text-[#364354]">
                      {pkg.inclusions.map((inc, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#1E4E8C] shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{inc}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="pt-3 border-t border-[#E5E0D6] flex items-center justify-between text-xs">
                    <span className="text-[#667080]">{pkg.turnaroundNote}</span>
                    <button
                      type="button"
                      onClick={() => onNavigate('/quote')}
                      className="font-semibold text-[#0D1C33] hover:text-[#1E4E8C] cursor-pointer"
                    >
                      Request Quote
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
