export interface RouteSeoMeta {
  title: string;
  description: string;
  canonicalPath?: string;
  noindex?: boolean;
  type?: 'website' | 'article';
  breadcrumbs?: Array<{ name: string; path: string }>;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}

const SITE_NAME = 'BusinessHub Global';

function setMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setLinkTag(rel: string, href: string, hreflang?: string) {
  const selector = hreflang
    ? `link[rel="${rel}"][hreflang="${hreflang}"]`
    : `link[rel="${rel}"]:not([hreflang])`;
  let el = document.head.querySelector(selector) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    if (hreflang) el.setAttribute('hreflang', hreflang);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function setRouteJsonLd(payload: Record<string, unknown> | Array<Record<string, unknown>> | null) {
  const id = 'bh-route-jsonld';
  let script = document.getElementById(id) as HTMLScriptElement | null;
  if (!payload) {
    script?.remove();
    return;
  }
  if (!script) {
    script = document.createElement('script');
    script.id = id;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(payload);
}

export function applyRouteSeo(meta: RouteSeoMeta) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const fullTitle = meta.title.includes(SITE_NAME) ? meta.title : `${meta.title} — ${SITE_NAME}`;
  document.title = fullTitle;

  const cleanPath = (meta.canonicalPath ?? window.location.pathname).replace(/^\/#/, '') || '/';
  const normalizedPath = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;
  const canonicalUrl = `${window.location.origin}${normalizedPath}`;

  setMetaTag('name', 'description', meta.description);
  setMetaTag('name', 'robots', meta.noindex ? 'noindex, nofollow' : 'index, follow');

  setMetaTag('property', 'og:site_name', SITE_NAME);
  setMetaTag('property', 'og:type', meta.type || 'website');
  setMetaTag('property', 'og:title', fullTitle);
  setMetaTag('property', 'og:description', meta.description);
  setMetaTag('property', 'og:url', canonicalUrl);

  setMetaTag('name', 'twitter:card', 'summary_large_image');
  setMetaTag('name', 'twitter:title', fullTitle);
  setMetaTag('name', 'twitter:description', meta.description);

  if (!meta.noindex) {
    setLinkTag('canonical', canonicalUrl);
  } else {
    document.head.querySelector('link[rel="canonical"]')?.remove();
  }

  const graphs: Array<Record<string, unknown>> = [];
  if (meta.breadcrumbs && meta.breadcrumbs.length > 0) {
    graphs.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: meta.breadcrumbs.map((item, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: item.name,
        item: `${window.location.origin}${item.path.startsWith('/') ? item.path : `/${item.path}`}`,
      })),
    });
  }
  if (meta.jsonLd) {
    if (Array.isArray(meta.jsonLd)) {
      graphs.push(...meta.jsonLd);
    } else {
      graphs.push(meta.jsonLd);
    }
  }
  setRouteJsonLd(graphs.length === 1 ? graphs[0] : graphs.length > 1 ? graphs : null);
}

/**
 * Returns default SEO metadata for any known clean URL route.
 * Private routes (login, register, portals, admin) always receive noindex, nofollow.
 */
export function getStaticRouteSeo(pathname: string): RouteSeoMeta | null {
  const map: Record<string, RouteSeoMeta> = {
    '/': {
      title: 'BusinessHub Global — Digital Solutions & Global Business Partner',
      description:
        'Integrated web development, growth marketing, branding, business setup guidance, online application assistance, and enterprise digital services worldwide.',
      canonicalPath: '/',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'BusinessHub Global',
        url: typeof window !== 'undefined' ? window.location.origin : '',
        potentialAction: {
          '@type': 'SearchAction',
          target: typeof window !== 'undefined' ? `${window.location.origin}/services?q={search_term_string}` : '',
          'query-input': 'required name=search_term_string',
        },
      },
    },
    '/services': {
      title: 'Digital Services Catalog — 18 Divisions',
      description:
        'Explore 18 integrated service divisions covering web engineering, digital marketing, branding, business setup, IT support, training, and online assistance.',
      canonicalPath: '/services',
      breadcrumbs: [
        { name: 'Home', path: '/' },
        { name: 'Services', path: '/services' },
      ],
    },
    '/industries': {
      title: 'Industries We Serve',
      description:
        'Tailored digital operations, growth marketing, software, and administrative support for startups, SMEs, corporations, institutions, and individuals.',
      canonicalPath: '/industries',
      breadcrumbs: [
        { name: 'Home', path: '/' },
        { name: 'Industries', path: '/industries' },
      ],
    },
    '/portfolio': {
      title: 'Featured Work & Case Study Examples',
      description:
        'Review illustrative digital delivery case studies spanning web platforms, brand identities, automated workflows, and growth campaigns.',
      canonicalPath: '/portfolio',
      breadcrumbs: [
        { name: 'Home', path: '/' },
        { name: 'Portfolio', path: '/portfolio' },
      ],
    },
    '/pricing': {
      title: 'Pricing & Engagement Packages',
      description:
        'Transparent engagement models from one-time project launches to monthly retainers, annual partnerships, and dedicated enterprise digital teams.',
      canonicalPath: '/pricing',
      breadcrumbs: [
        { name: 'Home', path: '/' },
        { name: 'Pricing', path: '/pricing' },
      ],
    },
    '/about': {
      title: 'About BusinessHub Global',
      description:
        'Learn how BusinessHub Global unites strategy, engineering, creative delivery, and accountable business operations for clients worldwide.',
      canonicalPath: '/about',
      breadcrumbs: [
        { name: 'Home', path: '/' },
        { name: 'About', path: '/about' },
      ],
    },
    '/contact': {
      title: 'Contact & Consultation',
      description:
        'Connect with BusinessHub Global to discuss digital projects, service contracts, business growth initiatives, or international support.',
      canonicalPath: '/contact',
      breadcrumbs: [
        { name: 'Home', path: '/' },
        { name: 'Contact', path: '/contact' },
      ],
    },
    '/faq': {
      title: 'Frequently Asked Questions',
      description:
        'Clear answers on pricing estimates, project ownership, contracts, confidentiality, official portal compliance, and global availability.',
      canonicalPath: '/faq',
      breadcrumbs: [
        { name: 'Home', path: '/' },
        { name: 'FAQ', path: '/faq' },
      ],
    },
    '/quote': {
      title: 'Request a Service Quote',
      description:
        'Submit a brief for web development, branding, digital marketing, document preparation, online applications, or a full digital partnership.',
      canonicalPath: '/request-service',
      breadcrumbs: [
        { name: 'Home', path: '/' },
        { name: 'Request Service', path: '/request-service' },
      ],
    },
    '/request-service': {
      title: 'Request a Service Quote',
      description:
        'Submit a brief for web development, branding, digital marketing, document preparation, online applications, or a full digital partnership.',
      canonicalPath: '/request-service',
      breadcrumbs: [
        { name: 'Home', path: '/' },
        { name: 'Request Service', path: '/request-service' },
      ],
    },
    '/global': {
      title: 'Global Services Marketplace — Worldwide Coverage',
      description:
        'Discover verified country-specific business setup, online application assistance, digital growth, and professional remote services across 69+ markets.',
      canonicalPath: '/global',
      breadcrumbs: [
        { name: 'Home', path: '/' },
        { name: 'Global Marketplace', path: '/global' },
      ],
    },
    '/global/countries': {
      title: 'Countries & Markets Directory',
      description:
        'Browse international market coverage and verified official government guidance portals across Europe, North America, Asia-Pacific, Africa, and the Middle East.',
      canonicalPath: '/global/countries',
      breadcrumbs: [
        { name: 'Home', path: '/' },
        { name: 'Global Marketplace', path: '/global' },
        { name: 'Countries', path: '/global/countries' },
      ],
    },
    '/kenya': {
      title: 'Kenya Services Marketplace',
      description:
        'Access verified guidance and administrative support for eCitizen, KRA/iTax, BRS, NTSA, HELB, KUCCPS, 47 counties, and digital business services in Kenya.',
      canonicalPath: '/kenya',
      breadcrumbs: [
        { name: 'Home', path: '/' },
        { name: 'Kenya Marketplace', path: '/kenya' },
      ],
    },
    '/kenya/counties': {
      title: 'Kenya 47 Counties Service Directory',
      description:
        'Explore online readiness and county-level business permit, land, and administrative guidance across all 47 Kenyan counties.',
      canonicalPath: '/kenya/counties',
      breadcrumbs: [
        { name: 'Home', path: '/' },
        { name: 'Kenya Marketplace', path: '/kenya' },
        { name: '47 Counties', path: '/kenya/counties' },
      ],
    },
    '/kenya/providers': {
      title: 'Verified Providers Network — Kenya',
      description:
        'Directory of verified service providers supporting clients on the BusinessHub Global Kenya marketplace.',
      canonicalPath: '/kenya/providers',
      breadcrumbs: [
        { name: 'Home', path: '/' },
        { name: 'Kenya Marketplace', path: '/kenya' },
        { name: 'Providers', path: '/kenya/providers' },
      ],
    },
  };

  if (map[pathname]) return map[pathname];

  if (
    pathname === '/login' ||
    pathname === '/register' ||
    pathname === '/client-login' ||
    pathname === '/portal' ||
    pathname.startsWith('/portal/') ||
    pathname === '/dashboard' ||
    pathname.startsWith('/dashboard/') ||
    pathname === '/admin' ||
    pathname.startsWith('/admin/')
  ) {
    return {
      title: 'Private Workspace',
      description: 'Authenticated BusinessHub Global client and operations workspace.',
      noindex: true,
    };
  }

  return null;
}
