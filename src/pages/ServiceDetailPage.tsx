import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { FaqAccordion } from '../components/FaqAccordion';
import { SmartImage } from '../components/SmartImage';
import { SITE_CONFIG } from '../config/siteConfig';
import { SERVICE_DIVISIONS, getDivisionBySlug } from '../data/servicesData';

interface ServiceDetailPageProps {
  slug: string;
  highlightedService?: string;
  onNavigate: (path: string) => void;
}

export function ServiceDetailPage({
  slug,
  highlightedService,
  onNavigate,
}: ServiceDetailPageProps) {
  const division = getDivisionBySlug(slug);

  if (!division) {
    return (
      <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-24 text-center space-y-5">
        <h1 className="font-display text-3xl font-bold text-[#0D1C33]">Division not found</h1>
        <p className="text-[#435061]">
          The requested service division could not be located in our catalog.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/services')}
          className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Services Directory
        </button>
      </div>
    );
  }

  const currentIdx = SERVICE_DIVISIONS.findIndex((d) => d.slug === division.slug);
  const nextDivision = SERVICE_DIVISIONS[(currentIdx + 1) % SERVICE_DIVISIONS.length];

  return (
    <div className="bg-white">
      {/* Hero */}
      <section className="bg-[#07111F] text-white py-14 lg:py-20">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-8">
          <button
            type="button"
            onClick={() => onNavigate('/services')}
            className="inline-flex items-center gap-1.5 text-sm text-slate-300 hover:text-[#B89352] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            All 18 service divisions
          </button>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <p className="text-xs font-semibold text-[#B89352] tracking-wide">
                  Division {division.code} · {division.cluster}
                </p>
                <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight leading-tight">
                  {division.name}
                </h1>
                <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
                  {division.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(
                      `/quote?division=${encodeURIComponent(division.slug)}${
                        highlightedService
                          ? `&service=${encodeURIComponent(highlightedService)}`
                          : ''
                      }`
                    )
                  }
                  className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold rounded-md bg-[#B89352] text-[#07111F] hover:bg-[#CAA86A] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Request Service
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/pricing')}
                  className="text-sm font-semibold text-white border-b border-white/30 hover:border-[#B89352] pb-1 transition-colors cursor-pointer whitespace-nowrap"
                >
                  View contract models
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="h-64 lg:h-full rounded-lg overflow-hidden border border-white/10">
                <SmartImage
                  src={division.image}
                  alt={division.name}
                  title={`Division ${division.code}: ${division.shortName}`}
                  tone="navy"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Overview Meta Strip */}
      <section className="bg-[#FAF9F6] border-b border-[#E5E0D6]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
          <div>
            <p className="text-xs text-[#667080]">Estimated Duration</p>
            <p className="font-semibold text-[#0D1C33] mt-1">{division.estimatedDuration}</p>
          </div>
          <div>
            <p className="text-xs text-[#667080]">Pricing Model</p>
            <p className="font-semibold text-[#0D1C33] mt-1">{division.pricingModel}</p>
          </div>
          <div>
            <p className="text-xs text-[#667080]">Sample Starting Point</p>
            <p className="font-semibold text-[#1E4E8C] mt-1">{division.startingSampleRate}</p>
          </div>
          <div>
            <p className="text-xs text-[#667080]">Ideal For</p>
            <p className="font-semibold text-[#0D1C33] mt-1">{division.idealFor.join(' · ')}</p>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <section className="py-16 lg:py-24">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-20">
          {/* Features & Deliverables */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            <div className="space-y-5">
              <h2 className="font-display text-2xl font-bold text-[#0D1C33]">Key Features</h2>
              <ul className="space-y-3 border-t border-[#E5E0D6] pt-5">
                {division.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-3 text-sm sm:text-[15px] text-[#364354]">
                    <Check className="w-4 h-4 text-[#1E4E8C] shrink-0 mt-1" aria-hidden="true" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-5">
              <h2 className="font-display text-2xl font-bold text-[#0D1C33]">
                Standard Deliverables
              </h2>
              <ul className="space-y-3 border-t border-[#E5E0D6] pt-5">
                {division.deliverables.map((del) => (
                  <li key={del} className="flex items-start gap-3 text-sm sm:text-[15px] text-[#364354]">
                    <Check className="w-4 h-4 text-[#B38C46] shrink-0 mt-1" aria-hidden="true" />
                    <span>{del}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Complete Sub-Service Breakdown */}
          <div className="space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#1E4E8C]">
                Division {division.code} Services · {division.subServices.length} Specific Offerings
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0D1C33]">
                Choose a specific service to request
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {division.subServices.map((sub) => {
                const isSelected =
                  highlightedService &&
                  highlightedService.toLowerCase() === sub.name.toLowerCase();
                return (
                  <div
                    key={sub.id}
                    className={`flex flex-col justify-between p-6 rounded-lg border transition-colors ${
                      isSelected
                        ? 'border-[#1E4E8C] bg-[#1E4E8C]/[0.03]'
                        : 'border-[#E5E0D6] bg-white hover:border-slate-400'
                    }`}
                  >
                    <div className="space-y-2">
                      <p className="text-xs text-[#667080]">
                        {sub.pricingModel} · {sub.typicalDuration}
                      </p>
                      <h3 className="font-display text-lg font-bold text-[#0D1C33]">{sub.name}</h3>
                      <p className="text-sm text-[#435061] leading-relaxed">{sub.summary}</p>
                    </div>
                    <div className="pt-5">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate(
                            `/quote?division=${encodeURIComponent(
                              division.slug
                            )}&service=${encodeURIComponent(sub.name)}`
                          )
                        }
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E4E8C] hover:text-[#0D1C33] transition-colors cursor-pointer"
                      >
                        Request {sub.name}
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-[#667080]">{SITE_CONFIG.notices.pricingDisclaimer}</p>
          </div>

          {/* Division FAQ */}
          {division.faq.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              <div className="lg:col-span-4 space-y-2">
                <h2 className="font-display text-2xl font-bold text-[#0D1C33]">Division FAQ</h2>
                <p className="text-sm text-[#435061]">
                  Common questions before scoping {division.shortName}.
                </p>
              </div>
              <div className="lg:col-span-8">
                <FaqAccordion items={division.faq} defaultOpenIndex={0} />
              </div>
            </div>
          )}

          {/* Next Division */}
          <div className="pt-10 border-t border-[#E5E0D6] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#667080]">Next division in catalog</p>
              <p className="font-display text-xl font-bold text-[#0D1C33]">
                {nextDivision.code}. {nextDivision.name}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(`/services/${nextDivision.slug}`)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md border border-[#D4CDC0] text-[#0D1C33] hover:bg-[#0D1C33] hover:text-white hover:border-[#0D1C33] transition-colors cursor-pointer whitespace-nowrap"
            >
              Explore next division
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
