import { ArrowUpRight, Menu, User, X } from 'lucide-react';
import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { buildWhatsAppUrl, SITE_CONFIG } from '../config/siteConfig';
import { SERVICE_DIVISIONS } from '../data/servicesData';
import { useAuth } from '../lib/authContext';

interface LayoutProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  children: ReactNode;
}

// Clean single-row navigation: 5 concise single-line links
const HEADER_LINKS = [
  { label: 'Services', path: '/services' },
  { label: 'International', path: '/global' },
  { label: 'Pricing', path: '/pricing' },
  { label: 'About', path: '/about' },
  { label: 'Contact', path: '/contact' },
];

const MOBILE_EXTRA_LINKS = [
  { label: 'Home', path: '/' },
  { label: 'Business Solutions', path: '/business-solutions' },
  { label: 'Kenya Hub', path: '/kenya' },
  { label: 'Industries', path: '/industries' },
  { label: 'Portfolio', path: '/portfolio' },
  { label: 'FAQ', path: '/faq' },
];

export function Layout({ currentPath, onNavigate, children }: LayoutProps) {
  const { user, isAdmin, isStaff, signOutUser } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [currentPath]);

  const handleLinkClick = (e: MouseEvent<HTMLAnchorElement>, path: string) => {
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

  const dashboardPath = isAdmin || isStaff ? '/admin' : '/dashboard';

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFF] text-[#172033]">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E3E9F3]">
        <div aria-hidden="true" className="h-[3px] w-full bh-brand-bar" />
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 h-[66px] flex items-center justify-between gap-8">
          {/* Zone 1: Single text wordmark */}
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, '/')}
            className="font-display text-xl font-bold tracking-tight text-[#102A72] whitespace-nowrap shrink-0"
          >
            BusinessHub <span className="text-[#0756D8]">Global</span>
          </a>

          {/* Zone 2: 5 concise single-line text links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569]"
          >
            {HEADER_LINKS.map((item) => {
              const active = isNavActive(item.path);
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => handleLinkClick(e, item.path)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                    active ? 'text-[#0756D8] font-semibold' : 'hover:text-[#102A72]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 right-0 -bottom-[20px] h-[2px] bh-brand-bar"
                    />
                  )}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Auth action + mobile menu */}
          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <div className="hidden sm:flex items-center gap-3">
                <a
                  href={dashboardPath}
                  onClick={(e) => handleLinkClick(e, dashboardPath)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-md bg-[#0756D8] text-white hover:bg-[#102A72] transition-colors whitespace-nowrap shrink-0"
                >
                  <User className="w-4 h-4" aria-hidden="true" />
                  {isAdmin || isStaff ? 'Admin Console' : 'Dashboard'}
                </a>
                <button
                  type="button"
                  onClick={() => {
                    void signOutUser().then(() => onNavigate('/'));
                  }}
                  className="text-sm font-medium text-[#64748B] hover:text-[#102A72] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Log out
                </button>
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-4">
                <a
                  href="/login"
                  onClick={(e) => handleLinkClick(e, '/login')}
                  className="text-sm font-semibold text-[#102A72] hover:text-[#0756D8] transition-colors whitespace-nowrap shrink-0"
                >
                  Login
                </a>
                <a
                  href="/register"
                  onClick={(e) => handleLinkClick(e, '/register')}
                  className="inline-flex items-center justify-center px-5 py-2 text-sm font-semibold rounded-md bg-[#0756D8] text-white hover:bg-[#102A72] transition-colors whitespace-nowrap shrink-0"
                >
                  Register
                </a>
              </div>
            )}

            <button
              type="button"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((prev) => !prev)}
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-md border border-[#E3E9F3] text-[#102A72] hover:bg-[#F1F5FC] transition-colors cursor-pointer"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile drawer */}
        {menuOpen && (
          <div className="md:hidden border-t border-[#E3E9F3] bg-white text-[#172033]">
            <nav aria-label="Mobile navigation" className="px-5 py-5 space-y-1">
              {[...MOBILE_EXTRA_LINKS.slice(0, 1), ...HEADER_LINKS, ...MOBILE_EXTRA_LINKS.slice(1)].map((item) => (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => handleLinkClick(e, item.path)}
                  className={`block w-full text-left px-3 py-2.5 text-sm font-medium rounded-md transition-colors ${
                    isNavActive(item.path)
                      ? 'bg-[#EEF4FF] text-[#0756D8]'
                      : 'text-[#475569] hover:bg-[#F8FAFF]'
                  }`}
                >
                  {item.label}
                </a>
              ))}
              <div className="pt-4 mt-3 border-t border-[#E3E9F3] flex flex-col gap-2">
                {user ? (
                  <>
                    <a
                      href={dashboardPath}
                      onClick={(e) => handleLinkClick(e, dashboardPath)}
                      className="w-full py-2.5 px-4 text-center text-sm font-semibold rounded-md bg-[#0756D8] text-white"
                    >
                      {isAdmin || isStaff ? 'Open Admin Console' : 'Open Dashboard'}
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        void signOutUser().then(() => onNavigate('/'));
                      }}
                      className="w-full py-2.5 px-4 text-center text-sm font-medium rounded-md border border-[#E3E9F3] text-[#475569]"
                    >
                      Log out
                    </button>
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href="/login"
                      onClick={(e) => handleLinkClick(e, '/login')}
                      className="py-2.5 px-4 text-center text-sm font-semibold rounded-md border border-[#E3E9F3] text-[#102A72]"
                    >
                      Login
                    </a>
                    <a
                      href="/register"
                      onClick={(e) => handleLinkClick(e, '/register')}
                      className="py-2.5 px-4 text-center text-sm font-semibold rounded-md bg-[#0756D8] text-white"
                    >
                      Register
                    </a>
                  </div>
                )}
              </div>
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-[#102A72] text-blue-100 border-t border-white/10">
        <div aria-hidden="true" className="h-[3px] w-full bh-brand-bar" />
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-16 lg:py-20">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-12 pb-14 border-b border-white/15">
            <div className="lg:col-span-4 space-y-4">
              <a
                href="/"
                onClick={(e) => handleLinkClick(e, '/')}
                className="font-display text-2xl font-bold tracking-tight text-white inline-block"
              >
                {SITE_CONFIG.companyName}
              </a>
              <p className="text-sm font-medium text-pink-200">{SITE_CONFIG.tagline}</p>
              <p className="text-sm leading-relaxed text-blue-100/80 max-w-sm">
                Integrated web engineering, digital growth, corporate branding, business setup
                guidance, online application assistance, and remote operations under one partner.
              </p>
              <div className="pt-2 space-y-1.5 text-sm text-blue-100/80">
                <p>{SITE_CONFIG.contact.officeLabel}</p>
                <p>
                  <a
                    href={`mailto:${SITE_CONFIG.contact.email}`}
                    className="text-white hover:text-pink-200 transition-colors"
                  >
                    {SITE_CONFIG.contact.email}
                  </a>
                </p>
                <p>{SITE_CONFIG.contact.phoneDisplay}</p>
              </div>
            </div>

            <div className="lg:col-span-2 space-y-4">
              <h3 className="text-sm font-semibold text-white">Markets</h3>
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
                      className="text-blue-100/75 hover:text-white transition-colors"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-3 space-y-4">
              <h3 className="text-sm font-semibold text-white">Service Divisions</h3>
              <ul className="space-y-2.5 text-sm">
                {SERVICE_DIVISIONS.slice(0, 7).map((division) => (
                  <li key={division.slug}>
                    <a
                      href={`/services/${division.slug}`}
                      onClick={(e) => handleLinkClick(e, `/services/${division.slug}`)}
                      className="text-blue-100/75 hover:text-white transition-colors"
                    >
                      {division.code}. {division.shortName}
                    </a>
                  </li>
                ))}
                <li>
                  <a
                    href="/services"
                    onClick={(e) => handleLinkClick(e, '/services')}
                    className="inline-flex items-center gap-1 text-pink-200 hover:text-white transition-colors"
                  >
                    View all 18 divisions
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-3 space-y-4">
              <h3 className="text-sm font-semibold text-white">Company &amp; Account</h3>
              <ul className="space-y-2.5 text-sm">
                {[
                  { label: 'About BusinessHub', path: '/about' },
                  { label: 'Business Solutions', path: '/business-solutions' },
                  { label: 'Industries We Serve', path: '/industries' },
                  { label: 'Portfolio & Examples', path: '/portfolio' },
                  { label: 'Pricing & Packages', path: '/pricing' },
                  { label: 'FAQ', path: '/faq' },
                  { label: 'Request a Service', path: '/request-service' },
                  { label: 'Contact Us', path: '/contact' },
                  { label: 'Login', path: '/login' },
                  { label: 'Register', path: '/register' },
                ].map((link) => (
                  <li key={link.path}>
                    <a
                      href={link.path}
                      onClick={(e) => handleLinkClick(e, link.path)}
                      className="text-blue-100/75 hover:text-white transition-colors"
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
                    className="inline-flex items-center gap-1 text-blue-100/75 hover:text-white transition-colors"
                  >
                    WhatsApp Desk
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-blue-100/70">
            <p>© {new Date().getFullYear()} {SITE_CONFIG.companyName}. All rights reserved.</p>
            <div className="flex flex-wrap items-center gap-5">
              <a href="/sitemap.xml" className="hover:text-white transition-colors">
                Sitemap
              </a>
              <a href="/robots.txt" className="hover:text-white transition-colors">
                Robots
              </a>
              <span>Orders and formal requests require an authenticated account.</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
