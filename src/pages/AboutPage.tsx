import { ArrowRight } from 'lucide-react';
import { SmartImage } from '../components/SmartImage';
import { SITE_CONFIG } from '../config/siteConfig';
import { PLATFORM_ROADMAP, WHY_CHOOSE_ITEMS } from '../data/companyData';

interface AboutPageProps {
  onNavigate: (path: string) => void;
}

export function AboutPage({ onNavigate }: AboutPageProps) {
  return (
    <div className="bg-white">
      {/* Hero */}
      <section className="bg-[#102A72] text-white py-16 lg:py-24">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
            <p className="text-xs font-semibold text-pink-200 tracking-wide">
              About BusinessHub Global
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight leading-tight">
              Your Complete Digital Business Partner.
            </h1>
            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
              BusinessHub Global is a full-service digital solutions company built to help
              businesses, entrepreneurs, institutions, startups, and individuals establish their
              digital presence, manage online operations, strengthen their brands, attract
              customers, and access dependable professional services.
            </p>
          </div>
          <div className="lg:col-span-5">
            <div className="h-72 lg:h-full rounded-lg overflow-hidden border border-white/10">
              <SmartImage
                src={SITE_CONFIG.assets.heroHq}
                alt="BusinessHub Global corporate overview"
                title="BusinessHub Global"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Positioning & Principles */}
      <section className="py-16 lg:py-24 border-b border-[#E3E9F3]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-semibold text-[#0756D8] tracking-wide">Brand Positioning</p>
            <h2 className="font-display text-3xl font-bold text-[#102A72]">
              One coordinated operating partner across 18 specialized divisions.
            </h2>
            <p className="text-sm sm:text-base text-[#435061] leading-relaxed">
              Modern organizations often waste months stitching together separate web developers,
              design studios, ad buyers, compliance consultants, IT technicians, and administrative
              assistants. We remove that friction with unified briefs, clear deliverables, and
              accountable leadership.
            </p>
          </div>
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {WHY_CHOOSE_ITEMS.map((item) => (
              <div key={item.index} className="p-6 border border-[#E3E9F3] rounded-lg space-y-2.5">
                <p className="font-mono text-xs font-semibold text-[#0756D8] tabular-nums">
                  {item.index}.
                </p>
                <h3 className="font-display text-lg font-bold text-[#102A72]">{item.title}</h3>
                <p className="text-sm text-[#435061] leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Future Platform Roadmap (Phases 1-4) */}
      <section className="py-16 lg:py-24 bg-[#F8FAFF]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-12">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold text-[#0756D8] tracking-wide">
              Platform Architecture Roadmap
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#102A72]">
              Engineered cleanly today for multi-phase growth.
            </h2>
            <p className="text-sm sm:text-base text-[#435061] leading-relaxed">
              Our platform unites the Phase 1 corporate foundation, live Phase 2 Client Portal,
              live Phase 3 Enterprise Operations Control Center, and live Phase 4 AI &amp; Business
              Growth Intelligence Platform backed by PostgreSQL and server-side Gemini API.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {PLATFORM_ROADMAP.map((stage, i) => (
              <div
                key={stage.phase}
                className={`p-6 rounded-lg border flex flex-col gap-4 ${
                  i === 3
                    ? 'bg-[#102A72] text-white border-[#102A72]'
                    : 'bg-white text-[#172033] border-[#E3E9F3]'
                }`}
              >
                <div className="space-y-1">
                  <p
                    className={`text-xs font-medium ${
                      i === 3 ? 'text-[#0756D8]' : 'text-[#667080]'
                    }`}
                  >
                    {stage.phase} · {stage.status}
                  </p>
                  <h3 className="font-display text-lg font-bold leading-snug">{stage.title}</h3>
                </div>
                <ul
                  className={`space-y-2 text-xs sm:text-sm ${
                    i === 3 ? 'text-slate-300' : 'text-[#435061]'
                  }`}
                >
                  {stage.items.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="pt-4 flex flex-wrap gap-4">
            <button
              type="button"
              onClick={() => onNavigate('/quote')}
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-md bg-[#102A72] text-white hover:bg-[#0756D8] transition-colors cursor-pointer"
            >
              Start a Project or Contract
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/client-login')}
              className="inline-flex items-center px-5 py-3 text-sm font-semibold rounded-md border border-[#CBD5E7] text-[#102A72] hover:bg-white transition-colors cursor-pointer"
            >
              Open Client Portal
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
