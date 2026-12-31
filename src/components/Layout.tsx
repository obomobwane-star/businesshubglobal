import { ArrowUpRight, Menu, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { buildWhatsAppUrl, SITE_CONFIG } from '../config/siteConfig';
import { SERVICE_DIVISIONS } from '../data/servicesData';
import { useAuth } from '../lib/authContext';

interface LayoutProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  children: ReactNode;
}

const HEADER_LINKS = [
  { label: 'Services', path: '/services' },
  { label: 'Global', path: '/global' },
  { label: 'Kenya', path: '/kenya' },
  { label: 'Industries', path: '/industries' },
  { label: 'Portfolio', path: '/portfolio' },
  { label: 'Pricing', path: '/pricing' },
  { label: 'About', path: '/about' },
];

const MOBILE_EXTRA_LINKS = [
  { label: 'FAQ', path: '/faq' },
  { label: 'Contact Us', path: '/contact' },
  { label: 'Client Portal', path: '/client-login' },
];

export function Layout({ currentPath, onNavigate, children }: LayoutProps) {
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [currentPath]);

  const handleLinkClick = (path: string) => {
    setMenuOpen(false);
    onNavigate(path);
  };

  const isNavActive = (path: string) => {
    if (path === '/services') {
      return currentPath === '/services' || currentPath.startsWith('/services/');
    }
    if (path === '/kenya') {
      return currentPath === '/kenya' || currentPath.startsWith('/kenya/');
    }
    if (path === '/global') {
      return currentPath === '/global' || currentPath.startsWith('/global/');
    }
    return currentPath === path;
  };

  const isDarkHeroRoute = currentPath === '/';

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      {/* Strict 3-zone Top Bar Contract */}
      <header
        className={`sticky top-0 z-40 transition-colors duration-200 border-b ${
          isDarkHeroRoute
            ? 'bg-[#060D1A]/95 backdrop-blur-md border-white/10 text-white'
            : 'bg-white/95 backdrop-blur-md border-slate-200 text-slate-900'
        }`}
      >
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 h-[68px] flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => handleLinkClick('/')}
            className={`font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer ${
              isDarkHeroRoute ? 'text-white' : 'text-[#0B1528]'
            }`}
          >
            BusinessHub Global
          </button>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav
            aria-label="Primary navigation"
            className={`hidden md:flex items-center gap-5 lg:gap-6 text-sm font-medium ${
              isDarkHeroRoute ? 'text-slate-300' : 'text-slate-600'
            }`}
          >
            {HEADER_LINKS.map((item) => {
              const active = isNavActive(item.path);
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleLinkClick(item.path)}
                  className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    isDarkHeroRoute
                      ? active
                        ? 'text-white'
                        : 'hover:text-white'
                      : active
                      ? 'text-[#0B1528]'
                      : 'hover:text-[#0B1528]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className={`absolute left-0 right-0 -bottom-[21px] h-[2px] ${
                        isDarkHeroRoute ? 'bg-[#C6A15B]' : 'bg-[#1D4ED8]'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action (plus mobile menu toggle on small screens) */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleLinkClick(user ? '/portal' : '/client-login')}
              className={`hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isDarkHeroRoute
                  ? 'bg-[#C6A15B] text-[#060D1A] hover:bg-[#D4B16C]'
                  : 'bg-[#0B1528] text-white hover:bg-[#1D4ED8]'
              }`}
            >
              {user ? 'Client Portal' : 'Client Login'}
            </button>

            <button
              type="button"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
              className={`md:hidden inline-flex items-center justify-center w-10 h-10 rounded-md border transition-colors cursor-pointer ${
                isDarkHeroRoute
                  ? 'border-white/20 text-white hover:bg-white/10'
                  : 'border-slate-200 text-slate-900 hover:bg-slate-100'
              }`}
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile drawer */}
        {menuOpen && (
          <div
            className={`md:hidden border-t ${
              isDarkHeroRoute
                ? 'bg-[#0B1528] border-white/10 text-white'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <nav aria-label="Mobile navigation" className="px-5 py-5 space-y-1">
              {[...HEADER_LINKS, ...MOBILE_EXTRA_LINKS].map((item) => (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleLinkClick(item.path)}
                  className={`w-full text-left px-3 py-3 text-base font-medium rounded-md transition-colors cursor-pointer ${
                    isDarkHeroRoute
                      ? isNavActive(item.path)
                        ? 'bg-white/10 text-white'
                        : 'text-slate-200 hover:bg-white/5'
                      : isNavActive(item.path)
                      ? 'bg-slate-100 text-[#0B1528]'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              ))}
              <div className="pt-4 mt-3 border-t border-current/10">
                <button
                  type="button"
                  onClick={() => handleLinkClick('/quote')}
                  className={`w-full py-3 px-4 text-center text-sm font-semibold rounded-md cursor-pointer ${
                    isDarkHeroRoute
                      ? 'bg-[#C6A15B] text-[#060D1A]'
                      : 'bg-[#0B1528] text-white'
                  }`}
                >
                  Request a Quote
                </button>
              </div>
            </nav>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Quiet, authoritative corporate footer */}
      <footer className="bg-[#060D1A] text-slate-300 border-t border-white/10">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16 lg:py-20">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-12 pb-14 border-b border-white/10">
            {/* Brand column */}
            <div className="lg:col-span-4 space-y-4">
              <button
                type="button"
                onClick={() => handleLinkClick('/')}
                className="font-display text-xl font-bold tracking-tight text-white cursor-pointer"
              >
                {SITE_CONFIG.companyName}
              </button>
              <p className="text-sm font-medium text-[#C6A15B]">{SITE_CONFIG.tagline}</p>
              <p className="text-sm leading-relaxed text-slate-400 max-w-sm">
                Integrated digital solutions, software engineering, branding, marketing, business
                advisory, automation, and professional support delivered under one accountable
                partner.
              </p>
              <div className="pt-2 space-y-1.5 text-sm text-slate-400">
                <p>{SITE_CONFIG.contact.officeLabel}</p>
                <p>
                  <a
                    href={`mailto:${SITE_CONFIG.contact.email}`}
                    className="text-slate-200 hover:text-[#C6A15B] transition-colors"
                  >
                    {SITE_CONFIG.contact.email}
                  </a>
                </p>
                <p>{SITE_CONFIG.contact.phoneDisplay}</p>
              </div>
            </div>

            {/* Company column */}
            <div className="lg:col-span-2 space-y-4">
              <h3 className="font-display text-sm font-semibold text-white">Company</h3>
              <ul className="space-y-2.5 text-sm">
                {[
                  { label: 'Home', path: '/' },
                  { label: 'Global Marketplace', path: '/global' },
                  { label: 'All Countries', path: '/global/countries' },
                  { label: 'United Kingdom', path: '/global/united-kingdom' },
                  { label: 'United States', path: '/global/united-states' },
                  { label: 'Canada', path: '/global/canada' },
                  { label: 'Australia', path: '/global/australia' },
                  { label: 'UAE', path: '/global/uae' },
                  { label: 'Kenya Marketplace', path: '/kenya' },
                  { label: 'About Us', path: '/about' },
                  { label: 'Portfolio', path: '/portfolio' },
                  { label: 'Pricing & Packages', path: '/pricing' },
                  { label: 'FAQ', path: '/faq' },
                ].map((link) => (
                  <li key={link.path}>
                    <button
                      type="button"
                      onClick={() => handleLinkClick(link.path)}
                      className="text-slate-400 hover:text-white transition-colors cursor-pointer"
                    >
                      {link.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Key Divisions */}
            <div className="lg:col-span-3 space-y-4">
              <h3 className="font-display text-sm font-semibold text-white">Key Service Divisions</h3>
              <ul className="space-y-2.5 text-sm">
                {SERVICE_DIVISIONS.slice(0, 7).map((division) => (
                  <li key={division.slug}>
                    <button
                      type="button"
                      onClick={() => handleLinkClick(`/services/${division.slug}`)}
                      className="text-left text-slate-400 hover:text-white transition-colors cursor-pointer"
                    >
                      {division.code}. {division.shortName}
                    </button>
                  </li>
                ))}
                <li>
                  <button
                    type="button"
                    onClick={() => handleLinkClick('/services')}
                    className="inline-flex items-center gap-1 text-[#C6A15B] hover:text-[#DFBE7B] transition-colors cursor-pointer"
                  >
                    View all 18 divisions
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </li>
              </ul>
            </div>

            {/* Engagement & Portal */}
            <div className="lg:col-span-3 space-y-4">
              <h3 className="font-display text-sm font-semibold text-white">Client Actions</h3>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <button
                    type="button"
                    onClick={() => handleLinkClick('/quote')}
                    className="text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    Request a Quote
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleLinkClick('/contact')}
                    className="text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    Contact & Consultation
                  </button>
                </li>
                <li>
                  <a
                    href={buildWhatsAppUrl(
                      'Hello BusinessHub Global, I would like to discuss a digital service or business contract.'
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-slate-400 hover:text-white transition-colors"
                  >
                    WhatsApp Inquiry (Placeholder)
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleLinkClick('/client-login')}
                    className="text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    Client Login &amp; Portal
                  </button>
                </li>
              </ul>

              <div className="pt-4 border-t border-white/10">
                <p className="text-xs text-slate-500 mb-3">Connect (Configurable links)</p>
                <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
                  {SITE_CONFIG.social.map((item) => (
                    <a
                      key={item.label}
                      href={item.href}
                      target="_blank"
                      rel="noreferrer"
                      className="text-slate-400 hover:text-white transition-colors"
                    >
                      {item.label}
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-500">
            <p>
              © {new Date().getFullYear()} {SITE_CONFIG.companyName}. Worldwide Digital Services &amp; Enterprise Platform.
            </p>
            <p>Contact details, social links, and sample pricing are configurable prior to live launch.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
