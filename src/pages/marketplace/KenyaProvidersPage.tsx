import { ArrowLeft, ArrowRight, ShieldCheck, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  applyPageSeo,
  formatProviderType,
  type MarketplaceCategory,
  type MarketplaceCounty,
  type MarketplaceProvider,
} from './marketplaceShared';

interface KenyaProvidersPageProps {
  onNavigate: (path: string) => void;
}

export function KenyaProvidersPage({ onNavigate }: KenyaProvidersPageProps) {
  const [providers, setProviders] = useState<MarketplaceProvider[]>([]);
  const [categories, setCategories] = useState<MarketplaceCategory[]>([]);
  const [counties, setCounties] = useState<MarketplaceCounty[]>([]);
  const [catFilter, setCatFilter] = useState('');
  const [countyFilter, setCountyFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return applyPageSeo({
      title: 'Verified Kenyan Service Providers Directory | BusinessHub Global',
      description:
        'Find vetted staff, contractors, independent licensed professionals, and referral partners across Kenya.',
    });
  }, []);

  useEffect(() => {
    Promise.all([
      fetch('/api/marketplace/categories').then((r) => r.json()),
      fetch('/api/marketplace/counties').then((r) => r.json()),
    ])
      .then(([catRes, cntRes]) => {
        setCategories(Array.isArray(catRes?.categories) ? catRes.categories : []);
        setCounties(Array.isArray(cntRes?.counties) ? cntRes.counties : []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (catFilter) params.set('category', catFilter);
    if (countyFilter) params.set('county', countyFilter);
    if (typeFilter) params.set('providerType', typeFilter);
    fetch(`/api/marketplace/providers?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => setProviders(Array.isArray(data?.providers) ? data.providers : []))
      .catch(() => setProviders([]))
      .finally(() => setLoading(false));
  }, [catFilter, countyFilter, typeFilter]);

  return (
    <div className="bg-white">
      <section className="bg-[#07111F] text-white border-b border-white/10">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-12 space-y-4">
          <button
            type="button"
            onClick={() => onNavigate('/kenya')}
            className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Back to Kenya Marketplace
          </button>
          <h1 className="font-display text-3xl sm:text-4xl font-bold">Professional Service Providers</h1>
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
            Every profile distinguishes between BusinessHub Global employees, contracted specialists, independent licensed professionals, and referral partners. Only real verified or admin-approved profiles appear here — zero fabricated listings.
          </p>
        </div>
      </section>

      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-10 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <select
            aria-label="Filter by category"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="rounded-md border border-[#D4CDC0] px-3 py-2.5 text-sm bg-white"
          >
            <option value="">All service categories</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.shortName}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by county"
            value={countyFilter}
            onChange={(e) => setCountyFilter(e.target.value)}
            className="rounded-md border border-[#D4CDC0] px-3 py-2.5 text-sm bg-white"
          >
            <option value="">All counties</option>
            {counties.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.code} · {c.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by provider relationship"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-md border border-[#D4CDC0] px-3 py-2.5 text-sm bg-white"
          >
            <option value="">All provider types</option>
            <option value="employee">BusinessHub Staff</option>
            <option value="contractor">Contracted Specialist</option>
            <option value="independent_pro">Independent Professional</option>
            <option value="referral_partner">Referral Partner</option>
          </select>
        </div>

        {loading ? (
          <div className="h-44 rounded-lg border border-[#E5E0D6] bg-[#FAF9F6] animate-pulse" />
        ) : providers.length === 0 ? (
          <div className="rounded-lg border border-[#E5E0D6] bg-[#FAF9F6] p-10 text-center space-y-4">
            <Users className="w-8 h-8 text-[#1E4E8C] mx-auto" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-[#0D1C33]">
              No public verified providers listed yet
            </h2>
            <p className="text-sm text-[#435061] max-w-lg mx-auto leading-relaxed">
              We do not publish fake or placeholder specialist profiles. Administrators onboard and verify real accountants, advocates, engineers, editors, and digital professionals from the Admin Console. You can still submit a service request and our team will match you directly.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/kenya')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#0D1C33] text-white text-sm font-semibold hover:bg-[#1E4E8C] cursor-pointer"
              >
                Browse Services &amp; Request Help
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/contact')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md border border-[#D4CDC0] text-sm font-semibold text-[#0D1C33] hover:border-[#0D1C33] cursor-pointer"
              >
                Apply to Join as a Specialist
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {providers.map((p) => (
              <article
                key={p.id}
                className="rounded-lg border border-[#E5E0D6] bg-white p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wide">
                    <span className="text-[#1E4E8C]">{formatProviderType(p.providerType)}</span>
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      {p.verificationStatus === 'verified' ? 'Verified' : 'Pending Verification'}
                    </span>
                  </div>
                  <h2 className="font-display text-lg font-bold text-[#0D1C33]">{p.fullName}</h2>
                  {p.businessName && <p className="text-xs font-medium text-[#667080]">{p.businessName}</p>}
                  <p className="text-sm font-medium text-[#1E2B3D]">{p.specialty}</p>
                  {p.bio && <p className="text-xs text-[#435061] leading-relaxed line-clamp-3">{p.bio}</p>}
                  {p.qualifications && (
                    <p className="text-xs text-[#667080] pt-1">
                      <strong>Qualifications:</strong> {p.qualifications}
                    </p>
                  )}
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#0D1C33]">{p.pricingNote}</span>
                  <button
                    type="button"
                    onClick={() => onNavigate('/quote')}
                    className="font-semibold text-[#1E4E8C] hover:underline cursor-pointer"
                  >
                    Inquire
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
