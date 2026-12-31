import { ArrowRight, ArrowUpRight, Check } from 'lucide-react';
import { FaqAccordion } from '../components/FaqAccordion';
import { SmartImage } from '../components/SmartImage';
import { SITE_CONFIG } from '../config/siteConfig';
import {
  FAQ_ITEMS,
  GROWTH_PROCESS,
  INDUSTRIES,
  PORTFOLIO_PROJECTS,
  PRICING_PACKAGES,
  TESTIMONIALS_DEMO,
  TRUST_PILLARS,
  WHY_CHOOSE_ITEMS,
} from '../data/companyData';
import { SERVICE_DIVISIONS, getTotalSubServiceCount } from '../data/servicesData';

interface HomePageProps {
  onNavigate: (path: string) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const totalServices = getTotalSubServiceCount();
  const featuredDivisions = SERVICE_DIVISIONS.filter((d) =>
    ['A', 'D', 'B', 'K', 'H', 'G'].includes(d.code)
  );
  const featuredProjects = PORTFOLIO_PROJECTS.slice(0, 3);
  const contractHighlights = [
    PRICING_PACKAGES.find((p) => p.id === 'startup-launch-kit'),
    PRICING_PACKAGES.find((p) => p.id === 'monthly-growth'),
    PRICING_PACKAGES.find((p) => p.id === 'annual-partner'),
    PRICING_PACKAGES.find((p) => p.id === 'enterprise-outsourcing'),
  ].filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <div>
      {/* 1. HERO SECTION — Dark obsidian navy, single architectural anchor, crisp typography */}
      <section className="relative bg-[#060D1A] text-white overflow-hidden">
        <div className="absolute inset-0">
          <SmartImage
            src={SITE_CONFIG.assets.heroHq}
            alt="Modern international corporate headquarters representing BusinessHub Global"
            tone="navy"
            className="w-full h-full object-cover object-center opacity-50"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#060D1A] via-[#060D1A]/85 to-[#060D1A]/35"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#060D1A] via-transparent to-[#060D1A]/40"
          />
        </div>

        <div className="relative z-10 max-w-[1280px] mx-auto px-5 sm:px-8 pt-20 pb-20 lg:pt-28 lg:pb-28">
          <div className="max-w-3xl space-y-7">
            <p className="text-sm font-medium text-[#C6A15B] tracking-wide">
              BusinessHub Global · {SITE_CONFIG.tagline}
            </p>

            <h1
              className="font-display font-bold tracking-tight text-white leading-[1.08]"
              style={{ fontSize: 'clamp(2.35rem, 4.4vw, 3.85rem)' }}
            >
              We Build, Manage &amp; Grow Your Digital Business.
            </h1>

            <p className="text-base sm:text-lg leading-relaxed text-slate-300 max-w-2xl">
              {SITE_CONFIG.heroDescription}
            </p>

            <div className="flex flex-wrap items-center gap-5 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/quote')}
                className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold rounded-md bg-[#C6A15B] text-[#060D1A] hover:bg-[#D4B16C] transition-colors cursor-pointer whitespace-nowrap"
              >
                Request a Consultation
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('/services')}
                className="inline-flex items-center gap-1.5 py-2 text-sm font-semibold text-white border-b border-white/40 hover:border-[#C6A15B] hover:text-[#C6A15B] transition-colors cursor-pointer whitespace-nowrap"
              >
                Explore Our Services
              </button>
            </div>
          </div>
        </div>

        {/* 2. TRUST & COMPANY VALUE STRIP (full-width row below hero content) */}
        <div className="relative z-10 border-t border-white/10 bg-[#060D1A]/75 backdrop-blur-sm">
          <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-8 grid grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-6">
            {TRUST_PILLARS.map((item) => (
              <div key={item.label} className="space-y-1">
                <p className="font-display text-2xl sm:text-3xl font-bold text-white tabular-nums">
                  {item.value}
                </p>
                <p className="text-sm font-semibold text-[#C6A15B]">{item.label}</p>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. MAIN SERVICE DIVISIONS — Asymmetric bento layout highlighting key divisions */}
      <section className="py-20 lg:py-28 bg-white">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold text-[#1D4ED8] tracking-wide">
                Full-Service Catalog · Divisions A through R
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B1528]">
                Every core digital capability, coordinated under one roof.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/services')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B1528] border-b border-slate-300 hover:border-[#1D4ED8] hover:text-[#1D4ED8] pb-1 transition-colors self-start md:self-auto cursor-pointer whitespace-nowrap"
            >
              Browse all 18 divisions ({totalServices} services)
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredDivisions.map((division, idx) => {
              const isWide = idx === 0;
              return (
                <article
                  key={division.slug}
                  className={`group flex flex-col justify-between border border-slate-200 rounded-lg overflow-hidden bg-white hover:border-[#1D4ED8]/50 transition-colors ${
                    isWide ? 'lg:col-span-2' : ''
                  }`}
                >
                  {division.image && (
                    <div className={`overflow-hidden ${isWide ? 'h-64' : 'h-48'}`}>
                      <SmartImage
                        src={division.image}
                        alt={division.name}
                        title={division.name}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </div>
                  )}
                  <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between gap-6">
                    <div className="space-y-2.5">
                      <p className="text-xs font-medium text-slate-500">
                        Division {division.code} · {division.cluster}
                      </p>
                      <h3 className="font-display text-xl font-bold text-[#0B1528] tracking-tight">
                        {division.name}
                      </h3>
                      <p className="text-sm leading-relaxed text-slate-600">
                        {division.tagline}
                      </p>
                      <p className="text-xs text-slate-500 pt-1">
                        {division.subServices
                          .slice(0, isWide ? 5 : 3)
                          .map((s) => s.name)
                          .join(' · ')}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                      <span className="text-xs font-medium text-slate-500 tabular-nums">
                        {division.subServices.length} services
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/services/${division.slug}`)}
                        className="inline-flex items-center gap-1 text-sm font-semibold text-[#1D4ED8] hover:text-[#0B1528] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Explore division
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Quiet text index of the remaining 12 divisions so visitors immediately see breadth */}
          <div className="mt-10 pt-8 border-t border-slate-200">
            <p className="text-xs font-semibold text-slate-500 mb-5">
              Additional specialized divisions available immediately
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-3">
              {SERVICE_DIVISIONS.filter(
                (d) => !['A', 'D', 'B', 'K', 'H', 'G'].includes(d.code)
              ).map((division) => (
                <button
                  key={division.slug}
                  type="button"
                  onClick={() => onNavigate(`/services/${division.slug}`)}
                  className="group flex items-center justify-between py-2 border-b border-slate-100 text-left hover:border-[#1D4ED8] transition-colors cursor-pointer"
                >
                  <span className="text-sm text-slate-700 group-hover:text-[#0B1528] truncate pr-2">
                    <span className="font-mono text-xs text-slate-400 mr-2">{division.code}.</span>
                    {division.shortName}
                  </span>
                  <ArrowUpRight
                    className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#1D4ED8] shrink-0"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. WHY CHOOSE BUSINESSHUB — Architectural 2-column split */}
      <section className="py-20 lg:py-28 bg-slate-50 border-y border-slate-200">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <p className="text-xs font-semibold text-[#1D4ED8] tracking-wide">
                Why BusinessHub Global
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B1528]">
                Built like a dependable corporate department, not a loose freelancer network.
              </h2>
              <p className="text-base leading-relaxed text-slate-600">
                Businesses lose momentum when web developers blame marketers and designers lack
                business context. Our operating model keeps strategy, delivery, and long-term
                stewardship aligned.
              </p>
            </div>
            <div className="rounded-lg overflow-hidden h-72 lg:h-80">
              <SmartImage
                src={SITE_CONFIG.assets.strategyRoom}
                alt="Senior strategists reviewing a corporate digital roadmap"
                title="Executive Digital Strategy"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-center">
            <div className="divide-y divide-slate-200 border-y border-slate-200">
              {WHY_CHOOSE_ITEMS.map((item) => (
                <div key={item.index} className="py-7 grid grid-cols-1 sm:grid-cols-12 gap-4">
                  <div className="sm:col-span-2">
                    <span className="font-mono text-sm font-medium text-[#1D4ED8] tabular-nums">
                      {item.index}.
                    </span>
                  </div>
                  <div className="sm:col-span-10 space-y-2">
                    <h3 className="font-display text-lg sm:text-xl font-bold text-[#0B1528]">
                      {item.title}
                    </h3>
                    <p className="text-sm sm:text-[15px] leading-relaxed text-slate-600">
                      {item.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. INDUSTRIES WE SERVE */}
      <section className="py-20 lg:py-24 bg-white">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold text-[#1D4ED8] tracking-wide">
                Industries We Serve
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B1528]">
                Tailored digital support across commercial, institutional, and individual needs.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/industries')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B1528] border-b border-slate-300 hover:border-[#1D4ED8] hover:text-[#1D4ED8] pb-1 transition-colors self-start md:self-auto cursor-pointer whitespace-nowrap"
            >
              View sector playbooks
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {INDUSTRIES.slice(0, 8).map((industry, idx) => (
              <div
                key={industry.id}
                className="flex flex-col justify-between p-6 border border-slate-200 rounded-lg bg-white hover:border-slate-400 transition-colors"
              >
                <div className="space-y-2.5">
                  <p className="font-mono text-xs text-slate-400 tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </p>
                  <h3 className="font-display text-base font-bold text-[#0B1528]">
                    {industry.name}
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-600">{industry.summary}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. FEATURED PROJECTS & PORTFOLIO SHOWCASE */}
      <section className="py-20 lg:py-28 bg-[#0B1528] text-white">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold text-[#C6A15B] tracking-wide">
                Featured Work · Illustrative Demo Case Studies
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                How integrated execution turns briefs into working systems.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/portfolio')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-white border-b border-white/30 hover:border-[#C6A15B] hover:text-[#C6A15B] pb-1 transition-colors self-start md:self-auto cursor-pointer whitespace-nowrap"
            >
              View full portfolio
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-7">
            {featuredProjects.map((project) => (
              <article
                key={project.id}
                className="flex flex-col bg-[#11203B] border border-white/10 rounded-lg overflow-hidden"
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
                    <p className="text-xs text-slate-400">
                      {project.category} · {project.clientType} · Demo Case Study
                    </p>
                    <h3 className="font-display text-lg font-bold text-white leading-snug">
                      {project.title}
                    </h3>
                    <p className="text-sm text-slate-300 leading-relaxed">{project.summary}</p>
                  </div>
                  <div className="pt-4 border-t border-white/10 grid grid-cols-2 gap-4">
                    {project.metrics.map((metric) => (
                      <div key={metric.label}>
                        <p className="font-display text-base font-bold text-[#C6A15B] tabular-nums">
                          {metric.value}
                        </p>
                        <p className="text-xs text-slate-400">{metric.label}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 7. BUSINESS GROWTH PROCESS */}
      <section className="py-20 lg:py-24 bg-white">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
          <div className="max-w-2xl space-y-3 mb-14">
            <p className="text-xs font-semibold text-[#1D4ED8] tracking-wide">
              Our Business Growth Process
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B1528]">
              Four disciplined steps from initial brief to sustained growth.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 border-t border-slate-200 pt-10">
            {GROWTH_PROCESS.map((stage) => (
              <div key={stage.step} className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-[#1D4ED8] tabular-nums">
                    {stage.step}
                  </span>
                  <span className="text-slate-500">{stage.duration}</span>
                </div>
                <h3 className="font-display text-xl font-bold text-[#0B1528]">{stage.title}</h3>
                <p className="text-sm leading-relaxed text-slate-600">{stage.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. CONTRACT & PARTNERSHIP SERVICES */}
      <section className="py-20 lg:py-28 bg-slate-50 border-y border-slate-200">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold text-[#1D4ED8] tracking-wide">
                Contracts &amp; Partnerships · Sample Estimates
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B1528]">
                Flexible engagement models built for single launches or ongoing outsourcing.
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/pricing')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B1528] border-b border-slate-300 hover:border-[#1D4ED8] hover:text-[#1D4ED8] pb-1 transition-colors self-start md:self-auto cursor-pointer whitespace-nowrap"
            >
              Compare all packages
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {contractHighlights.map((pkg) => (
              <div
                key={pkg.id}
                className="flex flex-col justify-between p-6 rounded-lg bg-white border border-slate-200"
              >
                <div className="space-y-4">
                  <div>
                    <p className="text-xs font-medium text-slate-500 capitalize">
                      {pkg.model.replace('-', ' ')}
                    </p>
                    <h3 className="font-display text-lg font-bold text-[#0B1528] mt-1">
                      {pkg.name}
                    </h3>
                  </div>
                  <div>
                    <p className="font-display text-2xl font-bold text-[#0B1528] tabular-nums">
                      {pkg.samplePrice}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">{pkg.billingNote}</p>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">{pkg.description}</p>
                  <ul className="space-y-2 pt-2">
                    {pkg.features.slice(0, 3).map((feat) => (
                      <li key={feat} className="flex items-start gap-2 text-xs text-slate-700">
                        <Check
                          className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onNavigate(
                      `/quote?model=${encodeURIComponent(pkg.name)}`
                    )
                  }
                  className="mt-6 w-full py-2.5 px-4 text-sm font-semibold rounded-md border border-slate-300 text-[#0B1528] hover:bg-[#0B1528] hover:text-white hover:border-[#0B1528] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {pkg.ctaLabel}
                </button>
              </div>
            ))}
          </div>

          <p className="mt-6 text-xs text-slate-500">{SITE_CONFIG.notices.pricingDisclaimer}</p>
        </div>
      </section>

      {/* 9. TESTIMONIALS — Clearly labeled demo content */}
      <section className="py-20 lg:py-24 bg-white">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
          <div className="max-w-2xl space-y-2 mb-12">
            <p className="text-xs font-semibold text-slate-500">
              Client Perspectives · Clearly Labeled Demo Content
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0B1528]">
              Structured partnerships designed for clarity and outcomes.
            </h2>
            <p className="text-sm text-slate-500">{SITE_CONFIG.notices.demoProofDisclaimer}</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {TESTIMONIALS_DEMO.map((t) => (
              <figure
                key={t.id}
                className="flex flex-col justify-between p-7 border border-slate-200 rounded-lg bg-slate-50/50 space-y-6"
              >
                <div className="space-y-4">
                  <p className="text-xs text-slate-500">
                    Illustrative Demo Entry · {t.divisionLabel}
                  </p>
                  <blockquote className="text-[15px] leading-relaxed text-slate-800">
                    “{t.quote}”
                  </blockquote>
                </div>
                <figcaption className="pt-4 border-t border-slate-200 space-y-1">
                  <p className="font-display text-sm font-bold text-[#0B1528]">{t.name}</p>
                  <p className="text-xs text-slate-600">
                    {t.role}, {t.organization}
                  </p>
                  <p className="text-xs font-medium text-[#1D4ED8] pt-1">{t.outcome}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* 10. FAQ PREVIEW */}
      <section className="py-20 lg:py-24 bg-slate-50 border-t border-slate-200">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-4 space-y-4">
            <p className="text-xs font-semibold text-[#1D4ED8] tracking-wide">
              Frequently Asked Questions
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#0B1528]">
              Clear answers before you engage.
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Review how pricing, ownership, contracts, and our Phase 1–4 platform roadmap work.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/faq')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] hover:text-[#0B1528] transition-colors cursor-pointer whitespace-nowrap"
            >
              Read all FAQs
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <div className="lg:col-span-8">
            <FaqAccordion items={FAQ_ITEMS.slice(0, 5)} defaultOpenIndex={0} />
          </div>
        </div>
      </section>

      {/* 11. FINAL STRONG CTA */}
      <section className="bg-[#060D1A] text-white py-20 lg:py-24">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 flex flex-col lg:flex-row lg:items-center justify-between gap-10">
          <div className="max-w-2xl space-y-4">
            <p className="text-xs font-semibold text-[#C6A15B] tracking-wide">
              Start a Conversation
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Ready to consolidate your digital operations under one accountable partner?
            </h2>
            <p className="text-base text-slate-300 leading-relaxed">
              Submit a single brief for a website, marketing retainer, corporate identity, online
              assistance bundle, or full digital department partnership.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/quote')}
              className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold rounded-md bg-[#C6A15B] text-[#060D1A] hover:bg-[#D4B16C] transition-colors cursor-pointer whitespace-nowrap"
            >
              Request a Quote
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/contact')}
              className="inline-flex items-center px-6 py-3.5 text-sm font-semibold rounded-md border border-white/25 text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
            >
              Contact Us
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
