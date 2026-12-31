import { ArrowLeft, ArrowRight, ExternalLink, MapPin, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  applyPageSeo,
  formatProviderType,
  KENYA_REGIONS,
  type MarketplaceCounty,
  type MarketplaceProvider,
  type MarketplaceService,
} from './marketplaceShared';

interface KenyaCountiesPageProps {
  countySlug?: string;
  onNavigate: (path: string) => void;
}

export function KenyaCountiesPage({ countySlug, onNavigate }: KenyaCountiesPageProps) {
  const [counties, setCounties] = useState<MarketplaceCounty[]>([]);
  const [region, setRegion] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [detail, setDetail] = useState<{
    county: MarketplaceCounty;
    countyServices: MarketplaceService[];
    nationalServices: MarketplaceService[];
    providers: MarketplaceProvider[];
  } | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    if (countySlug) return;
    return applyPageSeo({
      title: 'All 47 Kenyan Counties Digital Services Directory | BusinessHub Global',
      description:
        'Browse digital service readiness notes, Single Business Permits, land rates, bursaries, and online application guidance across all 47 counties in Kenya.',
    });
  }, [countySlug]);

  useEffect(() => {
    if (countySlug) return;
    setLoading(true);
    fetch('/api/marketplace/counties')
      .then((r) => r.json())
      .then((data) => setCounties(Array.isArray(data?.counties) ? data.counties : []))
      .catch(() => setCounties([]))
      .finally(() => setLoading(false));
  }, [countySlug]);

  useEffect(() => {
    if (!countySlug) {
      setDetail(null);
      return;
    }
    setDetailLoading(true);
    fetch(`/api/marketplace/counties/${encodeURIComponent(countySlug)}`)
      .then(async (r) => (r.ok ? r.json() : null))
      .then((data) => setDetail(data))
      .catch(() => setDetail(null))
      .finally(() => setDetailLoading(false));
  }, [countySlug]);

  useEffect(() => {
    if (!detail?.county) return;
    return applyPageSeo({
      title: `${detail.county.name} County (Code ${detail.county.code}) Services | BusinessHub Global`,
      description: `Single Business Permits, rates, bursaries, and digital service guidance for ${detail.county.name} County, Kenya.`,
    });
  }, [detail]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return counties.filter((c) => {
      if (region !== 'all' && c.region !== region) return false;
      if (!q) return true;
      return `${c.code} ${c.name} ${c.region}`.toLowerCase().includes(q);
    });
  }, [counties, region, search]);

  if (countySlug) {
    if (detailLoading) {
      return (
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16">
          <div className="h-52 rounded-lg border border-[#E5E0D6] bg-[#FAF9F6] animate-pulse" />
        </div>
      );
    }
    if (!detail) {
      return (
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-20 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#0D1C33]">County not found</h1>
          <button
            type="button"
            onClick={() => onNavigate('/kenya/counties')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#0D1C33] text-white text-sm font-semibold cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            All 47 Counties
          </button>
        </div>
      );
    }

    const { county, countyServices, nationalServices, providers } = detail;
    return (
      <div className="bg-white">
        <section className="bg-[#07111F] text-white border-b border-white/10">
          <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-12 space-y-4">
            <button
              type="button"
              onClick={() => onNavigate('/kenya/counties')}
              className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Back to all 47 counties
            </button>
            <p className="font-mono text-xs text-[#B89352]">
              COUNTY CODE {county.code} · {county.region.toUpperCase()} REGION
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold">{county.name} County Services</h1>
            <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
              {county.onlineReadinessNote}
            </p>
            {county.officialPortalUrl && (
              <a
                href={county.officialPortalUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#B89352] text-[#07111F] text-xs font-semibold hover:bg-[#CAA86A]"
              >
                Visit Official Portal <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        </section>

        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-12 space-y-12">
          <section className="space-y-4">
            <h2 className="font-display text-xl font-bold text-[#0D1C33]">Common County Assistance Areas</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {county.servicesOffered.map((item) => (
                <div key={item} className="p-4 rounded-md border border-[#E5E0D6] text-sm text-[#364354] font-medium">
                  {item}
                </div>
              ))}
            </div>
          </section>

          {countyServices.length > 0 && (
            <section className="space-y-4 pt-6 border-t border-[#E5E0D6]">
              <h2 className="font-display text-xl font-bold text-[#0D1C33]">County-Specific Service Guides</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {countyServices.map((svc) => (
                  <button
                    key={svc.slug}
                    type="button"
                    onClick={() => onNavigate(`/kenya/service/${svc.slug}`)}
                    className="text-left p-5 rounded-lg border border-[#E5E0D6] hover:border-[#1E4E8C] transition-colors space-y-2 cursor-pointer"
                  >
                    <h3 className="font-display text-sm font-bold text-[#0D1C33]">{svc.title}</h3>
                    <p className="text-xs text-[#435061] line-clamp-2">{svc.summary}</p>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E4E8C]">
                      View guide <ArrowRight className="w-3 h-3" aria-hidden="true" />
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {providers.length > 0 && (
            <section className="space-y-4 pt-6 border-t border-[#E5E0D6]">
              <h2 className="font-display text-xl font-bold text-[#0D1C33]">Professionals Serving {county.name}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {providers.map((p) => (
                  <div key={p.id} className="p-4 rounded-md border border-[#E5E0D6] space-y-1">
                    <p className="text-[11px] font-semibold text-[#1E4E8C] uppercase">{formatProviderType(p.providerType)}</p>
                    <p className="font-display text-sm font-bold text-[#0D1C33]">{p.fullName}</p>
                    <p className="text-xs text-[#435061]">{p.specialty}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="space-y-4 pt-6 border-t border-[#E5E0D6]">
            <h2 className="font-display text-xl font-bold text-[#0D1C33]">National Digital Services Available in {county.name}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {nationalServices.map((svc) => (
                <button
                  key={svc.slug}
                  type="button"
                  onClick={() => onNavigate(`/kenya/service/${svc.slug}`)}
                  className="text-left p-4 rounded-md border border-[#E5E0D6] hover:border-[#0D1C33] transition-colors space-y-1.5 cursor-pointer"
                >
                  <p className="font-display text-sm font-bold text-[#0D1C33]">{svc.title}</p>
                  <p className="text-xs text-[#435061] line-clamp-2">{svc.summary}</p>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    );
  }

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
          <h1 className="font-display text-3xl sm:text-4xl font-bold">All 47 Kenyan Counties</h1>
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
            Explore honest online-readiness notes, county permit assistance, and national services available across every county from 001 Mombasa to 047 Nairobi.
          </p>
        </div>
      </section>

      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-10 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative w-full md:max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search county name or code (e.g., 047, Kisumu)..."
              className="w-full pl-9 pr-3 py-2.5 rounded-md border border-[#D4CDC0] text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {KENYA_REGIONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRegion(r)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  region === r ? 'bg-[#0D1C33] text-white' : 'bg-[#F2EFE9] text-[#364354] hover:bg-slate-200'
                }`}
              >
                {r === 'all' ? 'All Regions' : r}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="h-24 rounded-md border border-[#E5E0D6] bg-[#FAF9F6] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {filtered.map((county) => (
              <button
                key={county.slug}
                type="button"
                onClick={() => onNavigate(`/kenya/counties/${county.slug}`)}
                className="text-left p-5 rounded-lg border border-[#E5E0D6] hover:border-[#1E4E8C] transition-colors space-y-2 cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-bold text-[#1E4E8C]">{county.code}</span>
                  <span className="text-[#667080]">{county.region}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#0D1C33] shrink-0" aria-hidden="true" />
                  <h2 className="font-display text-base font-bold text-[#0D1C33]">{county.name}</h2>
                </div>
                <p className="text-xs text-[#667080] line-clamp-2">{county.onlineReadinessNote}</p>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
