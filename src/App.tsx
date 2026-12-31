/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { Layout } from './components/Layout';
import { SERVICE_DIVISIONS } from './data/servicesData';
import { AuthProvider } from './lib/authContext';
import { applyRouteSeo, getStaticRouteSeo } from './lib/seo';
import { AboutPage } from './pages/AboutPage';
import { ClientLoginPage } from './pages/ClientLoginPage';
import { ContactPage } from './pages/ContactPage';
import { FaqPage } from './pages/FaqPage';
import { HomePage } from './pages/HomePage';
import { IndustriesPage } from './pages/IndustriesPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PortfolioPage } from './pages/PortfolioPage';
import { PricingPage } from './pages/PricingPage';
import { QuotePage } from './pages/QuotePage';
import { ServiceDetailPage } from './pages/ServiceDetailPage';
import { ServiceOrderPage } from './pages/ServiceOrderPage';
import { ServicesPage } from './pages/ServicesPage';
import { AdminPortalPage } from './pages/portal/AdminPortalPage';
import { ClientPortalPage } from './pages/portal/ClientPortalPage';
import { KenyaCountiesPage } from './pages/marketplace/KenyaCountiesPage';
import { KenyaMarketplacePage } from './pages/marketplace/KenyaMarketplacePage';
import { KenyaProvidersPage } from './pages/marketplace/KenyaProvidersPage';
import { KenyaServiceDetailPage } from './pages/marketplace/KenyaServiceDetailPage';
import { CountryServicePage } from './pages/global/CountryServicePage';
import { GlobalMarketplacePage } from './pages/global/GlobalMarketplacePage';
import { GlobalServiceDetailPage } from './pages/global/GlobalServiceDetailPage';

interface ParsedRoute {
  pathname: string;
  params: URLSearchParams;
}

const DIVISION_SLUG_SET = new Set(SERVICE_DIVISIONS.map((d) => d.slug));

// Known priority & international market slugs supported directly under /services/:slug as well as /global/:slug
const KNOWN_COUNTRY_ALIASES = new Set([
  'worldwide',
  'united-kingdom',
  'united-states',
  'canada',
  'australia',
  'new-zealand',
  'uae',
  'saudi-arabia',
  'qatar',
  'kuwait',
  'bahrain',
  'oman',
  'ireland',
  'germany',
  'france',
  'netherlands',
  'india',
  'singapore',
  'philippines',
  'south-africa',
  'kenya',
  'spain',
  'italy',
  'portugal',
  'belgium',
  'switzerland',
  'austria',
  'sweden',
  'norway',
  'denmark',
  'finland',
  'poland',
  'czech-republic',
  'romania',
  'greece',
  'hungary',
  'japan',
  'south-korea',
  'malaysia',
  'indonesia',
  'thailand',
  'vietnam',
  'pakistan',
  'bangladesh',
  'nigeria',
  'ghana',
  'egypt',
  'morocco',
  'tanzania',
  'uganda',
  'rwanda',
  'ethiopia',
  'brazil',
  'mexico',
  'colombia',
  'chile',
  'argentina',
  'peru',
]);

function normalizePath(rawPath: string): ParsedRoute {
  const normalized = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
  const [pathPart, queryPart = ''] = normalized.split('?');
  const cleanedPath =
    pathPart.length > 1 && pathPart.endsWith('/') ? pathPart.slice(0, -1) : pathPart;
  return {
    pathname: cleanedPath || '/',
    params: new URLSearchParams(queryPart),
  };
}

function readBrowserRoute(): ParsedRoute {
  // Seamlessly upgrade legacy hash URLs (e.g. /#/services -> /services) with zero redirect loops
  if (typeof window !== 'undefined' && window.location.hash.startsWith('#/')) {
    const upgraded = window.location.hash.slice(1);
    window.history.replaceState(null, '', upgraded);
    return normalizePath(upgraded);
  }
  if (typeof window === 'undefined') {
    return normalizePath('/');
  }
  return normalizePath(`${window.location.pathname}${window.location.search}`);
}

function AppRouter() {
  const [route, setRoute] = useState<ParsedRoute>(() => readBrowserRoute());

  useEffect(() => {
    const handlePopState = () => {
      setRoute(readBrowserRoute());
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((path: string) => {
    const target = path.startsWith('/') ? path : `/${path}`;
    const current = `${window.location.pathname}${window.location.search}`;
    if (current === target) {
      setRoute(normalizePath(target));
      window.scrollTo({ top: 0, behavior: 'auto' });
    } else {
      window.history.pushState(null, '', target);
      setRoute(normalizePath(target));
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const { pathname, params } = route;

  // Apply clean route-level SEO metadata and noindex directives on every route change
  useEffect(() => {
    const staticMeta = getStaticRouteSeo(pathname);
    if (staticMeta) {
      applyRouteSeo(staticMeta);
    }
  }, [pathname]);

  // Protected Client Portal (/portal or /dashboard) & Admin Control Center (/admin)
  if (
    pathname === '/portal' ||
    pathname.startsWith('/portal/') ||
    pathname === '/dashboard' ||
    pathname.startsWith('/dashboard/')
  ) {
    const prefix = pathname.startsWith('/dashboard') ? '/dashboard' : '/portal';
    const tab = pathname.startsWith(`${prefix}/`) ? pathname.slice(prefix.length + 1) : 'overview';
    return <ClientPortalPage onNavigateSite={navigate} initialTab={tab || 'overview'} />;
  }
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    const tab = pathname.startsWith('/admin/') ? pathname.slice('/admin/'.length) : 'overview';
    return <AdminPortalPage onNavigateSite={navigate} initialTab={tab || 'overview'} />;
  }

  function renderPublicPage() {
    if (pathname === '/') return <HomePage onNavigate={navigate} />;
    if (pathname === '/about') return <AboutPage onNavigate={navigate} />;
    if (pathname === '/services' || pathname === '/business-solutions') {
      return <ServicesPage initialQuery={params.get('q') || ''} onNavigate={navigate} />;
    }
    if (pathname.startsWith('/services/') && pathname.endsWith('/order')) {
      const slug = pathname.slice('/services/'.length, -'/order'.length);
      return (
        <ServiceOrderPage
          divisionSlug={DIVISION_SLUG_SET.has(slug) ? slug : undefined}
          initialService={params.get('service') || undefined}
          initialPackage={params.get('package') || params.get('model') || undefined}
          initialRequestType="service_order"
          onNavigate={navigate}
        />
      );
    }
    if (pathname.startsWith('/services/')) {
      const slug = pathname.slice('/services/'.length);
      if (DIVISION_SLUG_SET.has(slug)) {
        return (
          <ServiceDetailPage
            slug={slug}
            highlightedService={params.get('service') || undefined}
            onNavigate={navigate}
          />
        );
      }
      if (KNOWN_COUNTRY_ALIASES.has(slug)) {
        return <CountryServicePage countrySlug={slug} onNavigate={navigate} />;
      }
      return <NotFoundPage pathname={pathname} onNavigate={navigate} />;
    }
    if (pathname === '/order') {
      return (
        <ServiceOrderPage
          divisionSlug={params.get('division') || undefined}
          initialService={params.get('service') || undefined}
          initialPackage={params.get('package') || params.get('model') || undefined}
          initialRequestType="service_order"
          onNavigate={navigate}
        />
      );
    }
    if (pathname === '/industries') return <IndustriesPage onNavigate={navigate} />;
    if (pathname === '/portfolio') return <PortfolioPage onNavigate={navigate} />;
    if (pathname === '/pricing') return <PricingPage onNavigate={navigate} />;
    if (pathname === '/quote' || pathname === '/request-service') {
      return (
        <QuotePage
          initialDivisionSlug={params.get('division') || undefined}
          initialSubService={params.get('service') || undefined}
          initialContractModel={params.get('model') || undefined}
          onNavigate={navigate}
        />
      );
    }
    if (pathname === '/contact') return <ContactPage onNavigate={navigate} />;
    if (pathname === '/faq') return <FaqPage onNavigate={navigate} />;
    if (pathname === '/login' || pathname === '/client-login') {
      return <ClientLoginPage initialTab="login" onNavigate={navigate} />;
    }
    if (pathname === '/register') {
      return <ClientLoginPage initialTab="register" onNavigate={navigate} />;
    }
    if (pathname === '/kenya') {
      return (
        <KenyaMarketplacePage
          onNavigate={navigate}
          initialCategory={params.get('category') || undefined}
        />
      );
    }
    if (pathname === '/kenya/counties') {
      return <KenyaCountiesPage onNavigate={navigate} />;
    }
    if (pathname.startsWith('/kenya/counties/')) {
      const slug = pathname.slice('/kenya/counties/'.length);
      return <KenyaCountiesPage countySlug={slug} onNavigate={navigate} />;
    }
    if (pathname === '/kenya/providers') {
      return <KenyaProvidersPage onNavigate={navigate} />;
    }
    if (pathname.startsWith('/kenya/service/')) {
      const slug = pathname.slice('/kenya/service/'.length);
      return <KenyaServiceDetailPage slug={slug} onNavigate={navigate} />;
    }
    if (pathname === '/global') {
      return <GlobalMarketplacePage onNavigate={navigate} />;
    }
    if (pathname === '/global/countries') {
      return <GlobalMarketplacePage onNavigate={navigate} showAllCountriesDefault />;
    }
    if (pathname.startsWith('/global/service/')) {
      const slug = pathname.slice('/global/service/'.length);
      return (
        <GlobalServiceDetailPage
          slug={slug}
          countrySlug={params.get('country') || undefined}
          onNavigate={navigate}
        />
      );
    }
    if (pathname.startsWith('/global/')) {
      const countrySlug = pathname.slice('/global/'.length);
      return <CountryServicePage countrySlug={countrySlug} onNavigate={navigate} />;
    }
    return <NotFoundPage pathname={pathname} onNavigate={navigate} />;
  }

  return (
    <Layout currentPath={pathname} onNavigate={navigate}>
      {renderPublicPage()}
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}
