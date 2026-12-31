import { ArrowRight, Check, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { SmartImage } from '../components/SmartImage';
import { SITE_CONFIG } from '../config/siteConfig';
import { PORTFOLIO_PROJECTS } from '../data/companyData';
import type { PortfolioProject } from '../types';

interface PortfolioPageProps {
  onNavigate: (path: string) => void;
}

export function PortfolioPage({ onNavigate }: PortfolioPageProps) {
  const categories = useMemo(
    () => ['All', ...Array.from(new Set(PORTFOLIO_PROJECTS.map((p) => p.category)))],
    []
  );
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [activeProject, setActiveProject] = useState<PortfolioProject | null>(null);

  const visibleProjects = useMemo(
    () =>
      selectedCategory === 'All'
        ? PORTFOLIO_PROJECTS
        : PORTFOLIO_PROJECTS.filter((p) => p.category === selectedCategory),
    [selectedCategory]
  );

  return (
    <div className="bg-white">
      <section className="bg-[#07111F] text-white py-16 lg:py-20">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-5">
          <p className="text-xs font-semibold text-[#B89352] tracking-wide">
            Portfolio · Illustrative Demo Case Studies
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight max-w-3xl">
            Representative engagement architectures across our divisions.
          </h1>
          <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
            {SITE_CONFIG.notices.demoProofDisclaimer}
          </p>
        </div>
      </section>

      <section className="py-14 lg:py-20">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
          {/* Interactive category filter */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-4 mb-10 border-b border-[#E5E0D6]">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#0D1C33] text-white'
                    : 'bg-[#F2EFE9] text-[#435061] hover:text-[#0D1C33]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {visibleProjects.map((project) => (
              <article
                key={project.id}
                className="flex flex-col border border-[#E5E0D6] rounded-lg overflow-hidden bg-white hover:border-[#1E4E8C]/50 transition-colors"
              >
                <div className="h-52 overflow-hidden">
                  <SmartImage
                    src={project.image}
                    alt={project.title}
                    title={project.title}
                    tone={project.visualTone}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                  <div className="space-y-2.5">
                    <p className="text-xs text-[#667080]">
                      Division {project.divisionCode} · {project.category} · {project.year}
                    </p>
                    <h2 className="font-display text-lg font-bold text-[#0D1C33] leading-snug">
                      {project.title}
                    </h2>
                    <p className="text-sm text-[#435061] leading-relaxed">{project.summary}</p>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                    <span className="text-xs text-[#667080]">Illustrative demo</span>
                    <button
                      type="button"
                      onClick={() => setActiveProject(project)}
                      className="inline-flex items-center gap-1 text-sm font-semibold text-[#1E4E8C] hover:text-[#0D1C33] cursor-pointer whitespace-nowrap"
                    >
                      View blueprint
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Case Study Detail Modal */}
      {activeProject && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="case-study-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
          onClick={() => setActiveProject(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-lg bg-white text-[#0D1726] shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-56 overflow-hidden">
              <SmartImage
                src={activeProject.image}
                alt={activeProject.title}
                title={activeProject.title}
                tone={activeProject.visualTone}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                aria-label="Close case study details"
                onClick={() => setActiveProject(null)}
                className="absolute top-4 right-4 w-9 h-9 rounded-md bg-white/95 text-[#0D1726] flex items-center justify-center hover:bg-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#667080]">
                  {activeProject.category} · {activeProject.clientType} · Illustrative Demo Case Study
                </p>
                <h2 id="case-study-title" className="font-display text-2xl font-bold text-[#0D1C33]">
                  {activeProject.title}
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm border-y border-[#E5E0D6] py-5">
                <div>
                  <p className="font-semibold text-[#0D1C33] mb-1">Challenge</p>
                  <p className="text-[#435061] leading-relaxed">{activeProject.challenge}</p>
                </div>
                <div>
                  <p className="font-semibold text-[#0D1C33] mb-1">Solution</p>
                  <p className="text-[#435061] leading-relaxed">{activeProject.solution}</p>
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-sm font-semibold text-[#0D1C33]">Deliverables Included</p>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activeProject.deliverables.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-sm text-[#364354]">
                      <Check className="w-4 h-4 text-[#1E4E8C] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-2">
                {activeProject.metrics.map((m) => (
                  <div key={m.label}>
                    <p className="font-display text-xl font-bold text-[#0D1C33] tabular-nums">
                      {m.value}
                    </p>
                    <p className="text-xs text-[#667080]">
                      {m.label} ({m.timeframe})
                    </p>
                  </div>
                ))}
              </div>

              <div className="pt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setActiveProject(null);
                    onNavigate('/quote');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] transition-colors cursor-pointer"
                >
                  Request a Similar Build
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveProject(null)}
                  className="px-4 py-2.5 text-sm font-medium text-[#364354] border border-[#D4CDC0] rounded-md hover:bg-[#FAF9F6] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
