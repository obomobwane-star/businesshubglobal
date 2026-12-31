import { ArrowRight, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  DIVISION_CLUSTERS,
  SERVICE_DIVISIONS,
  getTotalSubServiceCount,
} from '../data/servicesData';
import type { DivisionCluster } from '../types';

interface ServicesPageProps {
  onNavigate: (path: string) => void;
  initialQuery?: string;
}

export function ServicesPage({ onNavigate, initialQuery = '' }: ServicesPageProps) {
  const [query, setQuery] = useState(initialQuery);
  const [activeCluster, setActiveCluster] = useState<'All' | DivisionCluster>('All');

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  const totalCount = getTotalSubServiceCount();

  const filteredDivisions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SERVICE_DIVISIONS.filter((division) => {
      const matchesCluster = activeCluster === 'All' || division.cluster === activeCluster;
      if (!matchesCluster) return false;
      if (!q) return true;
      return (
        division.name.toLowerCase().includes(q) ||
        division.tagline.toLowerCase().includes(q) ||
        division.description.toLowerCase().includes(q) ||
        division.cluster.toLowerCase().includes(q) ||
        division.subServices.some(
          (s) => s.name.toLowerCase().includes(q) || s.summary.toLowerCase().includes(q)
        )
      );
    });
  }, [query, activeCluster]);

  return (
    <div className="bg-[#FAF9F6]">
      {/* Page Hero */}
      <section className="bg-[#07111F] text-[#F7F5F0] py-16 lg:py-20">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-5">
          <p className="text-xs font-semibold text-[#CAA86A] tracking-wide">
            Service Directory · 18 Divisions · {totalCount} Specialized Services
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight max-w-3xl">
            Complete Digital Solutions Catalog
          </h1>
          <p className="text-base sm:text-lg text-[#C6D0DE] max-w-2xl leading-relaxed">
            Browse every capability offered by BusinessHub Global—from software development and
            paid acquisition to corporate documentation, IT support, training, and research.
          </p>
        </div>
      </section>

      {/* Search & Filter Toolbar */}
      <section className="sticky top-[68px] z-30 bg-[#FAF9F6]/95 backdrop-blur-md border-b border-[#E5E0D6]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-4 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search any service (e.g., e-commerce, iTax, pitch deck, CRM)..."
                aria-label="Search services"
                className="w-full rounded-md border border-[#D4CDC0] bg-white pl-10 pr-9 py-2 text-sm text-[#0D1726] placeholder:text-slate-400 focus:border-[#1E4E8C] focus:outline-none focus:ring-2 focus:ring-[#1E4E8C]/15"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#364354] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0">
              <button
                type="button"
                onClick={() => setActiveCluster('All')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeCluster === 'All'
                    ? 'bg-[#0D1C33] text-white'
                    : 'bg-[#F2EFE9] text-[#435061] hover:text-[#0D1C33]'
                }`}
              >
                All Divisions (18)
              </button>
              {DIVISION_CLUSTERS.map((cluster) => (
                <button
                  key={cluster}
                  type="button"
                  onClick={() => setActiveCluster(cluster)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    activeCluster === cluster
                      ? 'bg-[#0D1C33] text-white'
                      : 'bg-[#F2EFE9] text-[#435061] hover:text-[#0D1C33]'
                  }`}
                >
                  {cluster}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Catalog Grid */}
      <section className="py-14 lg:py-20">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
          <p className="text-xs text-[#667080] mb-8 tabular-nums">
            Showing {filteredDivisions.length} of {SERVICE_DIVISIONS.length} divisions
            {query ? ` matching “${query}”` : ''}
          </p>

          {filteredDivisions.length === 0 ? (
            <div className="border border-[#E5E0D6] rounded-lg p-12 text-center space-y-4">
              <p className="font-display text-xl font-bold text-[#0D1C33]">
                No matching services found
              </p>
              <p className="text-sm text-[#435061]">
                Try a broader keyword or clear your search filter to view all 18 divisions.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setActiveCluster('All');
                }}
                className="px-4 py-2 text-sm font-semibold rounded-md bg-[#0D1C33] text-white hover:bg-[#1E4E8C] transition-colors cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredDivisions.map((division) => (
                <article
                  key={division.slug}
                  className="flex flex-col justify-between p-6 sm:p-7 border border-[#E5E0D6] rounded-lg bg-white hover:border-[#1E4E8C]/50 transition-colors"
                >
                  <div className="space-y-4">
                    <div className="flex items-baseline justify-between gap-4">
                      <p className="text-xs font-medium text-[#667080]">
                        Division {division.code} · {division.cluster}
                      </p>
                      <span className="text-xs text-[#667080] tabular-nums shrink-0">
                        {division.subServices.length} items
                      </span>
                    </div>

                    <div className="space-y-2">
                      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0D1C33] tracking-tight">
                        {division.name}
                      </h2>
                      <p className="text-sm leading-relaxed text-[#435061]">
                        {division.description}
                      </p>
                    </div>

                    {/* Full sub-service list cleanly formatted */}
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 pt-3 border-t border-slate-100">
                      {division.subServices.map((sub) => (
                        <li key={sub.id}>
                          <button
                            type="button"
                            onClick={() =>
                              onNavigate(
                                `/services/${division.slug}?service=${encodeURIComponent(sub.name)}`
                              )
                            }
                            className="text-left text-xs sm:text-[13px] text-[#364354] hover:text-[#1E4E8C] transition-colors cursor-pointer"
                          >
                            • {sub.name}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 pt-5 border-t border-[#E5E0D6] flex flex-wrap items-center justify-between gap-4">
                    <div className="text-xs text-[#667080]">
                      <p className="font-medium text-[#1E2B3D]">{division.startingSampleRate}</p>
                      <p>{division.estimatedDuration}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/services/${division.slug}`)}
                        className="text-sm font-semibold text-[#364354] hover:text-[#0D1C33] cursor-pointer whitespace-nowrap"
                      >
                        View details
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate(`/request-service?division=${encodeURIComponent(division.slug)}`)
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-[#07111F] text-[#F7F5F0] hover:bg-[#1E4E8C] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Request Service
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
