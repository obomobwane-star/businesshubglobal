import { ArrowUpRight, Menu, X } from 'lucide-react';
import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { buildWhatsAppUrl, SITE_CONFIG } from '../config/siteConfig';
import { SERVICE_DIVISIONS } from '../data/servicesData';
import { useAuth } from '../lib/authContext';

interface LayoutProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  children: ReactNode;
}

// Strict 3-zone Top Bar Contract: 5 concise single-line links
const HEADER_LINKS = [
  { label: 'Services', path: '/services' },
  { label: 'Global', path: '/global' },
  { label: 'Pricing', path: '/pricing' },
  { label: 'Portfolio', path: '/portfolio' },
  { label: 'About', path: '/about' },
];

const MOBILE_EXTRA_LINKS = [
  { label: 'Kenya Marketplace', path: '/kenya' },
  { label: 'Industries', path: '/industries' },
  { label: 'FAQ', path: '/faq' },
  { label: 'Contact', path: '/contact' },
  { label: 'Request Service', path: '/request-service' },
];

export function Layout({ currentPath, onNavigate, children }: LayoutProps) {
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [currentPath]);

  const handleLinkClick = (e: MouseEvent<HTMLAnchorElement>, path: string) => {
    // Allow standard modifier-key new-tab opening for crawlers and desktop power users
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    setMenuOpen(false);
    onNavigate(path);
  };

  const isNavActive = (path: string) => {
    if (path === '/services') {
      return currentPath === '/services' || currentPath.startsWith('/services/');
    }
    if (path === '/global') {
      return (
        currentPath === '/global' ||
        currentPath.startsWith('/global/') ||
        currentPath === '/kenya' ||
        currentPath.startsWith('/kenya/')
      );
    }
    return currentPath === path;
  };

  const isDarkHeroRoute = currentPath === '/';
  const portalPath = user ? '/dashboard' : '/login';

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#0D1726]">
      {/* Strict 3-zone Top Bar Contract */}
      <header
        className={`sticky top-0 z-40 transition-colors duration-200 border-b ${
          isDarkHeroRoute
            ? 'bg-[#07111F]/95 backdrop-blur-md border-[#F7F5F0]/10 text-[#F7F5F0]'
            : 'bg-[#FAF9F6]/95 backdrop-blur-md border-[#E5E0D6] text-[#0D1726]'
        }`}
      >
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 h-[68px] flex items-center justify-between gap-8">
          {/* Zone 1: Single text wordmark */}
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, '/')}
            className={`font-display text-xl font-semibold tracking-tight whitespace-nowrap shrink-0 ${
              isDarkHeroRoute ? 'text-[#F7F5F0]' : 'text-[#07111F]'
            }`}
          >
            BusinessHub Global
          </a>

          {/* Zone 2: 5 concise single-line text links */}
          <nav
            aria-label="Primary navigation"
            className={`hidden md:flex items-center gap-7 text-sm font-medium ${
              isDarkHeroRoute ? 'text-[#C6D0DE]' : 'text-[#435061]'
            }`}
          >
            {HEADER_LINKS.map((item) => {
              const active = isNavActive(item.path);
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => handleLinkClick(e, item.path)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                    isDarkHeroRoute
                      ? active
                        ? 'text-[#F7F5F0]'
                        : 'hover:text-[#F7F5F0]'
                      : active
                      ? 'text-[#07111F]'
                      : 'hover:text-[#07111F]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className={`absolute left-0 right-0 -bottom-[21px] h-[2px] ${
                        isDarkHeroRoute ? 'bg-[#B89352]' : 'bg-[#B89352]'
                      }`}
                    />
                  )}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action + mobile menu button */}
          <div className="flex items-center gap-3 shrink-0">
            <a
              href={portalPath}
              onClick={(e) => handleLinkClick(e, portalPath)}
              className={`hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                isDarkHeroRoute
                  ? 'bg-[#B89352] text-[#07111F] hover:bg-[#CAA86A]'
                  : 'bg-[#07111F] text-[#F7F5F0] hover:bg-[#1E4E8C]'
              }`}
            >
              {user ? 'Dashboard' : 'Client Login'}
            </a>

            <button
              type="button"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
              className={`md:hidden inline-flex items-center justify-center w-11 h-11 rounded-md border transition-colors cursor-pointer ${
                isDarkHeroRoute
                  ? 'border-[#F7F5F0]/20 text-[#F7F5F0] hover:bg-white/10'
                  : 'border-[#D4CDC0] text-[#0D1726] hover:bg-[#F2EFE9]'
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
                ? 'bg-[#0D1C33] border-[#F7F5F0]/10 text-[#F7F5F0]'
                : 'bg-[#FAF9F6] border-[#E5E0D6] text-[#0D1726]'
            }`}
          >
            <nav aria-label="Mobile navigation" className="px-5 py-5 space-y-1">
              {[...HEADER_LINKS, ...MOBILE_EXTRA_LINKS].map((item) => (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => handleLinkClick(e, item.path)}
                  className={`block w-full text-left px-3 py-3 text-base font-medium rounded-md transition-colors ${
                    isDarkHeroRoute
                      ? isNavActive(item.path)
                        ? 'bg-white/10 text-[#F7F5F0]'
                        : 'text-[#C6D0DE] hover:bg-white/5'
                      : isNavActive(item.path)
                      ? 'bg-[#F2EFE9] text-[#07111F]'
                      : 'text-[#435061] hover:bg-[#F2EFE9]'
                  }`}
                >
                  {item.label}
                </a>
              ))}
              <div className="pt-4 mt-3 border-t border-current/10 flex flex-col gap-2">
                <a
                  href={portalPath}
                  onClick={(e) => handleLinkClick(e, portalPath)}
                  className={`w-full py-3 px-4 text-center text-sm font-semibold rounded-md ${
                    isDarkHeroRoute
                      ? 'bg-[#B89352] text-[#07111F]'
                      : 'bg-[#07111F] text-[#F7F5F0]'
                  }`}
                >
                  {user ? 'Open Dashboard' : 'Client Login'}
                </a>
              </div>
            </nav>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Refined corporate luxury footer */}
      <footer className="bg-[#07111F] text-[#C6D0DE] border-t border-[#F7F5F0]/10">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16 lg:py-20">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-12 pb-14 border-b border-[#F7F5F0]/10">
            {/* Brand column */}
            <div className="lg:col-span-4 space-y-4">
              <a
                href="/"
                onClick={(e) => handleLinkClick(e, '/')}
                className="font-display text-2xl font-semibold tracking-tight text-[#F7F5F0] inline-block"
              >
                {SITE_CONFIG.companyName}
              </a>
              <p className="text-sm font-medium text-[#CAA86A]">{SITE_CONFIG.tagline}</p>
              <p className="text-sm leading-relaxed text-[#9AA8BC] max-w-sm">
                Integrated web engineering, digital growth, corporate branding, business setup
                guidance, online application assistance, and remote operations under one partner.
              </p>
              <div className="pt-2 space-y-1.5 text-sm text-[#9AA8BC]">
                <p>{SITE_CONFIG.contact.officeLabel}</p>
                <p>
                  <a
                    href={`mailto:${SITE_CONFIG.contact.email}`}
                    className="text-[#F7F5F0] hover:text-[#CAA86A] transition-colors"
                  >
                    {SITE_CONFIG.contact.email}
                  </a>
                </p>
                <p>{SITE_CONFIG.contact.phoneDisplay}</p>
              </div>
            </div>

            {/* Markets & Company */}
            <div className="lg:col-span-2 space-y-4">
              <h3 className="text-sm font-semibold text-[#F7F5F0]">Markets</h3>
              <ul className="space-y-2.5 text-sm">
                {[
                  { label: 'Global Marketplace', path: '/global' },
                  { label: 'All Countries', path: '/global/countries' },
                  { label: 'United Kingdom', path: '/services/united-kingdom' },
                  { label: 'United States', path: '/services/united-states' },
                  { label: 'Canada', path: '/services/canada' },
                  { label: 'Australia', path: '/services/australia' },
                  { label: 'UAE', path: '/services/uae' },
                  { label: 'Kenya Hub', path: '/kenya' },
                ].map((link) => (
                  <li key={link.path}>
                    <a
                      href={link.path}
                      onClick={(e) => handleLinkClick(e, link.path)}
                      className="text-[#9AA8BC] hover:text-[#F7F5F0] transition-colors"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Divisions */}
            <div className="lg:col-span-3 space-y-4">
              <h3 className="text-sm font-semibold text-[#F7F5F0]">Service Divisions</h3>
              <ul className="space-y-2.5 text-sm">
                {SERVICE_DIVISIONS.slice(0, 7).map((division) => (
                  <li key={division.slug}>
                    <a
                      href={`/services/${division.slug}`}
                      onClick={(e) => handleLinkClick(e, `/services/${division.slug}`)}
                      className="text-[#9AA8BC] hover:text-[#F7F5F0] transition-colors"
                    >
                      {division.code}. {division.shortName}
                    </a>
                  </li>
                ))}
                <li>
                  <a
                    href="/services"
                    onClick={(e) => handleLinkClick(e, '/services')}
                    className="inline-flex items-center gap-1 text-[#CAA86A] hover:text-[#E1C58E] transition-colors"
                  >
                    View all 18 divisions
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </li>
              </ul>
            </div>

            {/* Company & Portal */}
            <div className="lg:col-span-3 space-y-4">
              <h3 className="text-sm font-semibold text-[#F7F5F0]">Company &amp; Access</h3>
              <ul className="space-y-2.5 text-sm">
                {[
                  { label: 'About BusinessHub', path: '/about' },
                  { label: 'Industries We Serve', path: '/industries' },
                  { label: 'Portfolio & Examples', path: '/portfolio' },
                  { label: 'Pricing & Packages', path: '/pricing' },
                  { label: 'FAQ', path: '/faq' },
                  { label: 'Request a Service', path: '/request-service' },
                  { label: 'Contact & Consultation', path: '/contact' },
                  { label: 'Client Login', path: '/login' },
                  { label: 'Create Account', path: '/register' },
                ].map((link) => (
                  <li key={link.path}>
                    <a
                      href={link.path}
                      onClick={(e) => handleLinkClick(e, link.path)}
                      className="text-[#9AA8BC] hover:text-[#F7F5F0] transition-colors"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
                <li>
                  <a
                    href={buildWhatsAppUrl(
                      'Hello BusinessHub Global, I would like to discuss a digital service or business contract.'
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#9AA8BC] hover:text-[#F7F5F0] transition-colors"
                  >
                    WhatsApp Desk
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#8A98AD]">
            <p>
              © {new Date().getFullYear()} {SITE_CONFIG.companyName}. All rights reserved.
            </p>
            <div className="flex flex-wrap items-center gap-5">
              <a href="/sitemap.xml" className="hover:text-[#F7F5F0] transition-colors">
                Sitemap
              </a>
              <a href="/robots.txt" className="hover:text-[#F7F5F0] transition-colors">
                Robots
              </a>
              <span>Contact details and sample pricing remain configurable before live launch.</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
