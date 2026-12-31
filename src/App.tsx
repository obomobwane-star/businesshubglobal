/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { Layout } from './components/Layout';
import { AuthProvider } from './lib/authContext';
import { AboutPage } from './pages/AboutPage';
import { ClientLoginPage } from './pages/ClientLoginPage';
import { ContactPage } from './pages/ContactPage';
import { FaqPage } from './pages/FaqPage';
import { HomePage } from './pages/HomePage';
import { IndustriesPage } from './pages/IndustriesPage';
import { PortfolioPage } from './pages/PortfolioPage';
import { PricingPage } from './pages/PricingPage';
import { QuotePage } from './pages/QuotePage';
import { ServiceDetailPage } from './pages/ServiceDetailPage';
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

function parseRoute(rawPath?: string): ParsedRoute {
  const source = rawPath ?? (window.location.hash ? window.location.hash.slice(1) : '/');
  const normalized = source.startsWith('/') ? source : `/${source}`;
  const [pathPart, queryPart = ''] = normalized.split('?');
  const cleanedPath = pathPart.length > 1 && pathPart.endsWith('/') ? pathPart.slice(0, -1) : pathPart;
  return {
    pathname: cleanedPath || '/',
    params: new URLSearchParams(queryPart),
  };
}

function AppRouter() {
  const [route, setRoute] = useState<ParsedRoute>(() => parseRoute());

  useEffect(() => {
    const handleHashChange = () => {
      setRoute(parseRoute());
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigate = useCallback((path: string) => {
    const target = path.startsWith('/') ? path : `/${path}`;
    const nextHash = `#${target}`;
    if (window.location.hash === nextHash) {
      setRoute(parseRoute(target));
      window.scrollTo({ top: 0, behavior: 'auto' });
    } else {
      window.location.hash = target;
    }
  }, []);

  const { pathname, params } = route;

  // Protected Phase 2 Portal & Admin Console render their own full-height workspace shell
  if (pathname === '/portal' || pathname.startsWith('/portal/')) {
    const tab = pathname.startsWith('/portal/') ? pathname.slice('/portal/'.length) : 'overview';
    return <ClientPortalPage onNavigateSite={navigate} initialTab={tab || 'overview'} />;
  }
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    const tab = pathname.startsWith('/admin/') ? pathname.slice('/admin/'.length) : 'overview';
    return <AdminPortalPage onNavigateSite={navigate} initialTab={tab || 'overview'} />;
  }

  function renderPublicPage() {
    if (pathname === '/') return <HomePage onNavigate={navigate} />;
    if (pathname === '/about') return <AboutPage onNavigate={navigate} />;
    if (pathname === '/services') return <ServicesPage onNavigate={navigate} />;
    if (pathname.startsWith('/services/')) {
      const slug = pathname.slice('/services/'.length);
      return (
        <ServiceDetailPage
          slug={slug}
          highlightedService={params.get('service') || undefined}
          onNavigate={navigate}
        />
      );
    }
    if (pathname === '/industries') return <IndustriesPage onNavigate={navigate} />;
    if (pathname === '/portfolio') return <PortfolioPage onNavigate={navigate} />;
    if (pathname === '/pricing') return <PricingPage onNavigate={navigate} />;
    if (pathname === '/quote') {
      return (
        <QuotePage
          initialDivisionSlug={params.get('division') || undefined}
          initialSubService={params.get('service') || undefined}
          initialContractModel={params.get('model') || undefined}
        />
      );
    }
    if (pathname === '/contact') return <ContactPage onNavigate={navigate} />;
    if (pathname === '/faq') return <FaqPage onNavigate={navigate} />;
    if (pathname === '/client-login') return <ClientLoginPage onNavigate={navigate} />;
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
    return <HomePage onNavigate={navigate} />;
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
