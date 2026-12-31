import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Globe,
  Search,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { FaqAccordion } from '../components/FaqAccordion';
import { SmartImage } from '../components/SmartImage';
import { SITE_CONFIG } from '../config/siteConfig';
import {
  FAQ_ITEMS,
  GROWTH_PROCESS,
  PORTFOLIO_PROJECTS,
  PRICING_PACKAGES,
  WHY_CHOOSE_ITEMS,
} from '../data/companyData';
import { SERVICE_DIVISIONS, getTotalSubServiceCount } from '../data/servicesData';

interface HomePageProps {
  onNavigate: (path: string) => void;
}

const PRIORITY_MARKETS = [
  { name: 'United Kingdom', slug: 'united-kingdom', path: '/services/united-kingdom', status: 'Available' },
  { name: 'United States', slug: 'united-states', path: '/services/united-states', status: 'Available' },
  { name: 'Canada', slug: 'canada', path: '/services/canada', status: 'Available' },
  { name: 'Australia', slug: 'australia', path: '/services/australia', status: 'Available' },
  { name: 'United Arab Emirates', slug: 'uae', path: '/services/uae', status: 'Available' },
  { name: 'Kenya', slug: 'kenya', path: '/kenya', status: 'Full Hub' },
  { name: 'Ireland', slug: 'ireland', path: '/global/ireland', status: 'Partial / Remote' },
  { name: 'Singapore', slug: 'singapore', path: '/global/singapore', status: 'Available' },
  { name: 'Germany', slug: 'germany', path: '/global/germany', status: 'Partial / Remote' },
  { name: 'South Africa', slug: 'south-africa', path: '/global/south-africa', status: 'Partial / Remote' },
  { name: 'India', slug: 'india', path: '/global/india', status: 'Partial / Remote' },
  { name: 'New Zealand', slug: 'new-zealand', path: '/global/new-zealand', status: 'Available' },
];

const FEATURED_SOLUTIONS = [
  {
    index: '01',
    title: 'Website & Software Engineering',
    category: 'Business · Technology',
    summary: 'Corporate websites, e-commerce stores, custom web applications, APIs, and ongoing maintenance.',
    path: '/services/web-software-development',
    image: SITE_CONFIG.assets.softwareStudio,
    wide: true,
  },
  {
    index: '02',
    title: 'Brand Identity & Creative Systems',
    category: 'Business · Design',
    summary: 'Visual identities, company profiles, pitch decks, packaging, and executive presentation systems.',
    path: '/services/branding-creative-studio',
    image: SITE_CONFIG.assets.brandingCraft,
    wide: false,
  },
  {
    index: '03',
    title: 'Business Registration & Setup Guidance',
    category: 'Entrepreneurs · Setup',
    summary: 'Administrative checklists, official portal guidance, and compliance preparation across verified markets.',
    path: '/global/service/company-registration-guidance',
    image: SITE_CONFIG.assets.strategyRoom,
    wide: false,
  },
  {
    index: '04',
    title: 'Online Application & Portal Assistance',
    category: 'Individuals · Institutions',
    summary: 'Guided preparation for public portals, scholarships, visas, tax filings, and document submissions without storing passwords.',
    path: '/global',
    image: SITE_CONFIG.assets.workspacePortal,
    wide: false,
  },
  {
    index: '05',
    title: 'Digital Marketing & Growth Campaigns',
    category: 'Business · Acquisition',
    summary: 'SEO strategy, paid media management, social calendars, conversion funnels, and clear performance reporting.',
    path: '/services/digital-marketing-account-management',
    image: '',
    wide: false,
  },
  {
    index: '06',
    title: 'Virtual Assistance & Remote Operations',
    category: 'Business · Personal',
    summary: 'Dedicated inbox coordination, scheduling, research, CRM upkeep, and day-to-day administrative support.',
    path: '/services/virtual-business-assistance',
    image: '',
    wide: false,
  },
  {
    index: '07',
    title: 'Document Preparation & Academic Editing',
    category: 'Individuals · Research',
    summary: 'Proofreading, formatting, executive reports, CVs, proposals, and integrity-compliant academic editing.',
    path: '/services/academic-professional-writing-support',
    image: '',
    wide: false,
  },
  {
    index: '08',
    title: 'International Business Expansion',
    category: 'Global · Cross-Border',
    summary: 'Country-aware market preparation connecting remote teams, localized guidance, and official portals.',
    path: '/global/countries',
    image: '',
    wide: false,
  },
];

const POPULAR_TAGS: Array<{ label: string; path: string }> = [
  { label: 'Corporate Website', path: '/services/web-software-development' },
  { label: 'SEO & Paid Ads', path: '/services/digital-marketing-account-management' },
  { label: 'Brand Identity', path: '/services/branding-creative-studio' },
  { label: 'UK Market Services', path: '/services/united-kingdom' },
  { label: 'US Market Services', path: '/services/united-states' },
  { label: 'Kenya eCitizen & KRA', path: '/kenya' },
];

export function HomePage({ onNavigate }: HomePageProps) {
  const totalServices = getTotalSubServiceCount();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCountryPath, setSelectedCountryPath] = useState('/global');
  const [pathway, setPathway] = useState<'business' | 'personal'>('business');

  const contractHighlights = [
    PRICING_PACKAGES.find((p) => p.id === 'startup-launch-kit'),
    PRICING_PACKAGES.find((p) => p.id === 'monthly-growth'),
    PRICING_PACKAGES.find((p) => p.id === 'annual-partner'),
    PRICING_PACKAGES.find((p) => p.id === 'enterprise-outsourcing'),
  ].filter((item): item is NonNullable<typeof item> => Boolean(item));

  const featuredProjects = PORTFOLIO_PROJECTS.slice(0, 3);

  const pathwayDivisions =
    pathway === 'business'
      ? SERVICE_DIVISIONS.filter((d) => ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].includes(d.code))
      : SERVICE_DIVISIONS.filter((d) => ['I', 'J', 'K', 'L', 'M', 'N', 'O', 'P'].includes(d.code));

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    if (q) {
      onNavigate(`/services?q=${encodeURIComponent(q)}`);
    } else {
      onNavigate(selectedCountryPath);
    }
  }

  return (
    <div>
      {/* 1. HERO — Deep midnight obsidian with bespoke headquarters architecture */}
      <section className="relative bg-[#102A72] text-[#FFFFFF] overflow-hidden">
        <div className="absolute inset-0">
          <SmartImage
            src={SITE_CONFIG.assets.heroHq}
            alt="Architectural atrium representing BusinessHub Global international operations"
            tone="navy"
            priority
            className="w-full h-full object-cover object-center opacity-55"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#102A72] via-[#102A72]/85 to-[#102A72]/35"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#102A72] via-transparent to-[#102A72]/40"
          />
        </div>

        <div className="relative z-10 max-w-[1280px] mx-auto px-5 sm:px-8 pt-20 pb-20 lg:pt-28 lg:pb-24">
          <div className="max-w-3xl space-y-7">
            <p className="text-sm font-medium text-pink-200 tracking-wide">
              BusinessHub Global · {SITE_CONFIG.tagline}
            </p>

            <h1
              className="font-display font-semibold tracking-tight text-[#FFFFFF] leading-[1.07]"
              style={{ fontSize: 'clamp(2.45rem, 4.6vw, 4.1rem)' }}
            >
              {SITE_CONFIG.heroHeadline}
            </h1>

            <p className="text-base sm:text-lg leading-relaxed text-[#D0D8E3] max-w-2xl">
              {SITE_CONFIG.heroDescription}
            </p>

            <div className="flex flex-wrap items-center gap-6 pt-2">
              <a
                href="/request-service"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/request-service');
                }}
                className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold rounded-md bg-[#0756D8] text-white hover:bg-[#7616B8] transition-colors whitespace-nowrap"
              >
                Request a Service
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>

              <a
                href="/services"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/services');
                }}
                className="inline-flex items-center gap-1.5 py-2 text-sm font-semibold text-[#FFFFFF] border-b border-[#FFFFFF]/40 hover:border-[#E60073] hover:text-pink-200 transition-colors whitespace-nowrap"
              >
                Explore 18 Divisions
              </a>
            </div>
          </div>
        </div>

        {/* Full-width structural capability strip (factual catalog figures only) */}
        <div className="relative z-10 border-t border-[#FFFFFF]/12 bg-[#102A72]/80 backdrop-blur-sm">
          <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-8 grid grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-6">
            {[
              { value: '18', label: 'Service Divisions', detail: `${totalServices} structured capabilities` },
              { value: '69+', label: 'Global Markets', detail: 'Honest availability tracking' },
              { value: '27', label: 'Verified Portals', detail: 'Direct official government links' },
              { value: '1', label: 'Unified Workspace', detail: 'Quotes, contracts, files, billing' },
            ].map((item) => (
              <div key={item.label} className="space-y-1">
                <p className="font-display text-2xl sm:text-3xl font-semibold text-[#FFFFFF] tabular-nums">
                  {item.value}
                </p>
                <p className="text-sm font-semibold text-pink-200">{item.label}</p>
                <p className="text-xs sm:text-sm text-[#9AA8BC]">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. SERVICES DISCOVERY — Search, Country Selector & Business/Personal Pathways */}
      <section className="py-16 lg:py-20 bg-[#F8FAFF] border-b border-[#E3E9F3]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-10">
          <div className="bh-card p-6 sm:p-8 space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#7616B8]">Service &amp; Market Finder</p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#172033]">
                  Find the right service for your business or location
                </h2>
              </div>
              <div className="flex items-center gap-1 p-1 bg-[#F1F5FC] rounded-md self-start">
                <button
                  type="button"
                  onClick={() => setPathway('business')}
                  className={`px-4 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                    pathway === 'business'
                      ? 'bg-white text-[#102A72] shadow-sm'
                      : 'text-[#435061] hover:text-[#102A72]'
                  }`}
                >
                  For Businesses
                </button>
                <button
                  type="button"
                  onClick={() => setPathway('personal')}
                  className={`px-4 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                    pathway === 'personal'
                      ? 'bg-white text-[#102A72] shadow-sm'
                      : 'text-[#435061] hover:text-[#102A72]'
                  }`}
                >
                  For Individuals
                </button>
              </div>
            </div>

            <form
              onSubmit={handleSearchSubmit}
              className="grid grid-cols-1 md:grid-cols-12 gap-3"
            >
              <div className="relative md:col-span-6">
                <Search
                  className="w-4 h-4 text-[#667080] absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search websites, branding, registration, marketing, academic editing..."
                  aria-label="Search BusinessHub Global services"
                  className="w-full rounded-md border border-[#CBD5E7] bg-[#F8FAFF] pl-10 pr-4 py-3 text-sm text-[#172033] placeholder:text-[#667080] focus:border-[#0756D8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0756D8]/15"
                />
              </div>

              <div className="relative md:col-span-4">
                <Globe
                  className="w-4 h-4 text-[#667080] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <select
                  aria-label="Select country or market"
                  value={selectedCountryPath}
                  onChange={(e) => setSelectedCountryPath(e.target.value)}
                  className="w-full rounded-md border border-[#CBD5E7] bg-[#F8FAFF] pl-10 pr-4 py-3 text-sm text-[#172033] focus:border-[#0756D8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0756D8]/15"
                >
                  <option value="/global">Worldwide (Remote Hub)</option>
                  <option value="/services/united-kingdom">United Kingdom</option>
                  <option value="/services/united-states">United States</option>
                  <option value="/services/canada">Canada</option>
                  <option value="/services/australia">Australia</option>
                  <option value="/services/uae">United Arab Emirates</option>
                  <option value="/kenya">Kenya (Full Hub)</option>
                  <option value="/global/countries">Browse all 69+ markets...</option>
                </select>
              </div>

              <button
                type="submit"
                className="md:col-span-2 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-md bg-[#102A72] text-[#FFFFFF] hover:bg-[#0756D8] transition-colors cursor-pointer whitespace-nowrap"
              >
                Explore
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#667080] pt-1">
              <span className="font-medium text-[#435061]">Popular searches:</span>
              {POPULAR_TAGS.map((tag) => (
                <a
                  key={tag.path}
                  href={tag.path}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(tag.path);
                  }}
                  className="text-[#0756D8] hover:text-[#102A72] underline underline-offset-4 decoration-[#0756D8]/30 hover:decoration-[#102A72] transition-colors whitespace-nowrap"
                >
                  {tag.label}
                </a>
              ))}
            </div>
          </div>

          {/* Pathway quick directory */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-3">
            {pathwayDivisions.map((division) => (
              <a
                key={division.slug}
                href={`/services/${division.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(`/services/${division.slug}`);
                }}
                className="group flex items-center justify-between py-3 border-b border-[#E3E9F3] hover:border-[#0756D8] transition-colors"
              >
                <span className="text-sm font-medium text-[#172033] group-hover:text-[#0756D8] truncate pr-2">
                  <span className="font-mono text-xs text-[#7616B8] mr-2">{division.code}.</span>
                  {division.shortName}
                </span>
                <ArrowUpRight
                  className="w-4 h-4 text-[#667080] group-hover:text-[#0756D8] shrink-0"
                  aria-hidden="true"
                />
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* 3. FEATURED SERVICES — Editorial asymmetric bento grid */}
      <section className="py-20 lg:py-28 bg-[#F8FAFF]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold text-[#7616B8]">Featured Capabilities</p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#172033] leading-tight">
                Core services designed to launch, operate, and scale modern organizations.
              </h2>
            </div>
            <a
              href="/services"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/services');
              }}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#172033] border-b border-[#CBD5E7] hover:border-[#0756D8] hover:text-[#0756D8] pb-1 transition-colors self-start md:self-auto whitespace-nowrap"
            >
              Browse full catalog ({totalServices} services)
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURED_SOLUTIONS.map((item) => (
              <article
                key={item.index}
                className={`group bh-card bh-card-hover overflow-hidden flex flex-col justify-between ${
                  item.wide ? 'lg:col-span-2' : ''
                }`}
              >
                {item.image && (
                  <div className={`overflow-hidden ${item.wide ? 'h-64' : 'h-48'}`}>
                    <SmartImage
                      src={item.image}
                      alt={item.title}
                      title={item.title}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  </div>
                )}
                <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between gap-6">
                  <div className="space-y-2.5">
                    <p className="text-xs text-[#667080]">
                      <span className="font-mono text-[#7616B8]">{item.index}.</span> {item.category}
                    </p>
                    <h3 className="text-lg sm:text-xl font-semibold text-[#172033] leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#435061]">{item.summary}</p>
                  </div>
                  <div className="pt-4 border-t border-[#F1F5FC] flex justify-end">
                    <a
                      href={item.path}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate(item.path);
                      }}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0756D8] hover:text-[#102A72] transition-colors whitespace-nowrap"
                    >
                      Learn more
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4. WHY BUSINESSHUB GLOBAL — Warm alabaster editorial split */}
      <section className="py-20 lg:py-28 bg-[#F1F5FC] border-y border-[#E3E9F3]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between gap-8">
            <div className="space-y-4">
              <p className="text-xs font-semibold text-[#7616B8]">Why BusinessHub Global</p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#172033] leading-tight">
                Structured accountability across every service line.
              </h2>
              <p className="text-base leading-relaxed text-[#435061]">
                Rather than coordinating disconnected vendors across time zones, clients receive a
                single platform connecting project tracking, written proposals, private documents,
                transparent invoicing, and verified official guidance.
              </p>
            </div>
            <div className="rounded-lg overflow-hidden h-72 lg:h-80 shadow-[0_8px_24px_rgba(7,17,31,0.06)]">
              <SmartImage
                src={SITE_CONFIG.assets.strategyRoom}
                alt="Executive digital strategy boardroom"
                title="Executive Digital Strategy"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-center">
            <div className="divide-y divide-[#DDD7CC] border-y border-[#DDD7CC]">
              {WHY_CHOOSE_ITEMS.map((item) => (
                <div key={item.index} className="py-6 grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-2">
                    <span className="font-mono text-sm font-medium text-[#7616B8] tabular-nums">
                      {item.index}.
                    </span>
                  </div>
                  <div className="sm:col-span-10 space-y-1.5">
                    <h3 className="text-lg font-semibold text-[#172033]">{item.title}</h3>
                    <p className="text-sm sm:text-[15px] leading-relaxed text-[#435061]">
                      {item.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. COUNTRIES & MARKETS SERVED — Direct clean URLs */}
      <section className="py-20 lg:py-24 bg-[#F8FAFF]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold text-[#7616B8]">International Coverage</p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#172033]">
                Country-aware services backed by verified official portals.
              </h2>
              <p className="text-sm text-[#435061]">
                We publish verified availability honestly—clearly distinguishing active hubs from
                partial remote guidance and markets awaiting verification.
              </p>
            </div>
            <a
              href="/global/countries"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/global/countries');
              }}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#172033] border-b border-[#CBD5E7] hover:border-[#0756D8] hover:text-[#0756D8] pb-1 transition-colors self-start md:self-auto whitespace-nowrap"
            >
              View all 69+ markets
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {PRIORITY_MARKETS.map((market) => (
              <a
                key={market.slug}
                href={market.path}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(market.path);
                }}
                className="group bh-card bh-card-hover p-5 flex items-center justify-between gap-4"
              >
                <div>
                  <p className="text-sm font-semibold text-[#172033] group-hover:text-[#0756D8] transition-colors">
                    {market.name}
                  </p>
                  <p className="text-xs text-[#667080] mt-0.5">{market.status}</p>
                </div>
                <ArrowRight
                  className="w-4 h-4 text-[#667080] group-hover:text-[#0756D8] shrink-0"
                  aria-hidden="true"
                />
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* 6. HOW IT WORKS */}
      <section className="py-20 lg:py-24 bg-[#102A72] text-[#FFFFFF]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
          <div className="max-w-2xl space-y-3 mb-14">
            <p className="text-xs font-semibold text-pink-200">How It Works</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#FFFFFF]">
              From initial inquiry to verified delivery in four clear stages.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 border-t border-[#FFFFFF]/15 pt-10">
            {GROWTH_PROCESS.map((stage) => (
              <div key={stage.step} className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-medium text-pink-200 tabular-nums">
                    {stage.step}
                  </span>
                  <span className="text-[#9AA8BC]">{stage.duration}</span>
                </div>
                <h3 className="text-lg font-semibold text-[#FFFFFF]">{stage.title}</h3>
                <p className="text-sm leading-relaxed text-[#C6D0DE]">{stage.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. SERVICE PACKAGES */}
      <section className="py-20 lg:py-28 bg-[#F8FAFF] border-b border-[#E3E9F3]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold text-[#7616B8]">Engagement Packages · Sample Estimates</p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#172033]">
                Flexible models built for single projects or ongoing operations.
              </h2>
            </div>
            <a
              href="/pricing"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/pricing');
              }}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#172033] border-b border-[#CBD5E7] hover:border-[#0756D8] hover:text-[#0756D8] pb-1 transition-colors self-start md:self-auto whitespace-nowrap"
            >
              Compare all packages
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {contractHighlights.map((pkg) => (
              <div key={pkg.id} className="bh-card p-6 flex flex-col justify-between">
                <div className="space-y-4">
                  <div>
                    <p className="text-xs font-medium text-[#667080] capitalize">
                      {pkg.model.replace('-', ' ')}
                    </p>
                    <h3 className="text-lg font-semibold text-[#172033] mt-1">{pkg.name}</h3>
                  </div>
                  <div>
                    <p className="font-display text-2xl font-semibold text-[#172033] tabular-nums">
                      {pkg.samplePrice}
                    </p>
                    <p className="text-xs text-[#667080] mt-1">{pkg.billingNote}</p>
                  </div>
                  <p className="text-sm text-[#435061] leading-relaxed">{pkg.description}</p>
                  <ul className="space-y-2 pt-2">
                    {pkg.features.slice(0, 3).map((feat) => (
                      <li key={feat} className="flex items-start gap-2 text-xs text-[#435061]">
                        <Check
                          className="w-3.5 h-3.5 text-[#7616B8] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <a
                  href={`/request-service?model=${encodeURIComponent(pkg.name)}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(`/request-service?model=${encodeURIComponent(pkg.name)}`);
                  }}
                  className="mt-6 w-full text-center py-2.5 px-4 text-sm font-semibold rounded-md border border-[#CBD5E7] text-[#172033] hover:bg-[#102A72] hover:text-[#FFFFFF] hover:border-[#102A72] transition-colors whitespace-nowrap"
                >
                  {pkg.ctaLabel}
                </a>
              </div>
            ))}
          </div>

          <p className="mt-6 text-xs text-[#667080]">{SITE_CONFIG.notices.pricingDisclaimer}</p>
        </div>
      </section>

      {/* 8. ILLUSTRATIVE CASE STUDIES & PROVIDER NETWORK */}
      <section className="py-20 lg:py-24 bg-[#F1F5FC] border-b border-[#E3E9F3]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 space-y-16">
          <div>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
              <div className="max-w-2xl space-y-2">
                <p className="text-xs font-semibold text-[#7616B8]">
                  Representative Delivery Scopes · Illustrative Examples
                </p>
                <h2 className="font-display text-3xl font-semibold text-[#172033]">
                  How multidisciplinary teams ship end-to-end work.
                </h2>
                <p className="text-xs text-[#667080]">{SITE_CONFIG.notices.demoProofDisclaimer}</p>
              </div>
              <a
                href="/portfolio"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/portfolio');
                }}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0756D8] hover:text-[#102A72] whitespace-nowrap"
              >
                View full portfolio
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {featuredProjects.map((project) => (
                <article key={project.id} className="bh-card overflow-hidden flex flex-col">
                  <div className="h-48 overflow-hidden">
                    <SmartImage
                      src={project.image}
                      alt={project.title}
                      title={project.title}
                      tone={project.visualTone}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                    <div className="space-y-2">
                      <p className="text-xs text-[#667080]">
                        {project.category} · Illustrative Example
                      </p>
                      <h3 className="text-base font-semibold text-[#172033] leading-snug">
                        {project.title}
                      </h3>
                      <p className="text-sm text-[#435061] leading-relaxed">{project.summary}</p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* Transparent provider network & authentic reviews note */}
          <div className="bh-card p-7 sm:p-9 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-2.5">
              <p className="text-xs font-semibold text-[#7616B8]">Verified Provider Network</p>
              <h3 className="font-display text-2xl font-semibold text-[#172033]">
                Real professionals verified before listing—never fabricated profiles or reviews.
              </h3>
              <p className="text-sm text-[#435061] leading-relaxed">
                BusinessHub Global only publishes specialist provider listings and customer reviews
                after verification. Licensed legal, tax, medical, and immigration advice is routed
                strictly to appropriately regulated professionals.
              </p>
            </div>
            <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-3">
              <a
                href="/kenya/providers"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/kenya/providers');
                }}
                className="px-5 py-2.5 text-sm font-semibold rounded-md bg-[#102A72] text-[#FFFFFF] hover:bg-[#0756D8] transition-colors whitespace-nowrap"
              >
                Provider Directory
              </a>
              <a
                href="/contact"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/contact');
                }}
                className="px-5 py-2.5 text-sm font-semibold rounded-md border border-[#CBD5E7] text-[#172033] hover:border-[#102A72] transition-colors whitespace-nowrap"
              >
                Apply to Join
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 9. FAQ */}
      <section className="py-20 lg:py-24 bg-[#F8FAFF]">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-4 space-y-4">
            <p className="text-xs font-semibold text-[#7616B8]">Frequently Asked Questions</p>
            <h2 className="font-display text-3xl font-semibold text-[#172033]">
              Clear answers before you engage.
            </h2>
            <p className="text-sm leading-relaxed text-[#435061]">
              Learn how pricing, project ownership, official portal compliance, and international
              availability work.
            </p>
            <a
              href="/faq"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/faq');
              }}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0756D8] hover:text-[#102A72] transition-colors whitespace-nowrap"
            >
              Read all FAQs
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>
          <div className="lg:col-span-8">
            <FaqAccordion items={FAQ_ITEMS.slice(0, 5)} defaultOpenIndex={0} />
          </div>
        </div>
      </section>

      {/* 10. FINAL CONVERSION CTA */}
      <section className="bg-[#102A72] text-[#FFFFFF] py-20 lg:py-24">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 flex flex-col lg:flex-row lg:items-center justify-between gap-10">
          <div className="max-w-2xl space-y-4">
            <p className="text-xs font-semibold text-pink-200">Start a Project</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#FFFFFF] leading-tight">
              Ready to bring your digital operations under one trusted partner?
            </h2>
            <p className="text-base text-[#C6D0DE] leading-relaxed">
              Submit one concise brief for web development, branding, digital marketing,
              administrative assistance, or an ongoing service contract.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <a
              href="/request-service"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/request-service');
              }}
              className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold rounded-md bg-[#0756D8] text-white hover:bg-[#7616B8] transition-colors whitespace-nowrap"
            >
              Request a Service
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </a>
            <a
              href="/contact"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/contact');
              }}
              className="inline-flex items-center px-6 py-3.5 text-sm font-semibold rounded-md border border-[#FFFFFF]/25 text-[#FFFFFF] hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              Contact Our Desk
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
