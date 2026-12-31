import { ArrowRight } from 'lucide-react';
import { INDUSTRIES } from '../data/companyData';
import { getDivisionBySlug } from '../data/servicesData';

interface IndustriesPageProps {
  onNavigate: (path: string) => void;
}

export function IndustriesPage({ onNavigate }: IndustriesPageProps) {
  return (
    <div className="bg-white">
      <section className="bg-[#07111F] text-white py-16 lg:py-20">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-5">
          <p className="text-xs font-semibold text-[#B89352] tracking-wide">Industries We Serve</p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight max-w-3xl">
            Digital capability tailored to how your sector actually operates.
          </h1>
          <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
            Every organization faces distinct buyer expectations, regulatory realities, and resource
            limits. Explore how our 18 divisions combine to serve key industries.
          </p>
        </div>
      </section>

      <section className="py-16 lg:py-24">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-8">
          {INDUSTRIES.map((industry, idx) => (
            <article
              key={industry.id}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 p-7 sm:p-9 border border-[#E5E0D6] rounded-lg bg-white"
            >
              <div className="lg:col-span-5 space-y-3">
                <p className="font-mono text-xs text-[#1E4E8C] tabular-nums">
                  {String(idx + 1).padStart(2, '0')} · Sector Focus
                </p>
                <h2 className="font-display text-2xl font-bold text-[#0D1C33]">{industry.name}</h2>
                <p className="text-sm leading-relaxed text-[#435061]">{industry.summary}</p>
              </div>

              <div className="lg:col-span-4 space-y-4 text-sm">
                <div>
                  <p className="text-xs font-semibold text-[#667080]">Typical Challenge</p>
                  <p className="text-[#364354] mt-1 leading-relaxed">{industry.challenges}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#667080]">Target Outcome</p>
                  <p className="text-[#364354] mt-1 leading-relaxed">{industry.outcomes}</p>
                </div>
              </div>

              <div className="lg:col-span-3 flex flex-col justify-between gap-5 border-t lg:border-t-0 lg:border-l border-[#E5E0D6] pt-5 lg:pt-0 lg:pl-7">
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-[#667080]">Recommended Divisions</p>
                  <ul className="space-y-2">
                    {industry.recommendedDivisionSlugs.map((slug) => {
                      const div = getDivisionBySlug(slug);
                      if (!div) return null;
                      return (
                        <li key={slug}>
                          <button
                            type="button"
                            onClick={() => onNavigate(`/services/${slug}`)}
                            className="text-left text-xs sm:text-sm font-medium text-[#0D1C33] hover:text-[#1E4E8C] transition-colors cursor-pointer"
                          >
                            {div.code}. {div.shortName}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('/quote')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E4E8C] hover:text-[#0D1C33] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Discuss this sector
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
