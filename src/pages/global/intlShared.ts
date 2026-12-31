import {
  Briefcase,
  Building2,
  Calculator,
  Globe,
  GraduationCap,
  HeartPulse,
  Home,
  Landmark,
  Languages,
  Laptop,
  Megaphone,
  Plane,
  Scale,
  ShoppingBag,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface IntlCountry {
  id: number;
  slug: string;
  isoCode: string;
  name: string;
  regionGroup: string;
  subregion: string;
  defaultCurrency: string;
  currencySymbol: string;
  defaultLocale: string;
  spellingVariant: string;
  timeZone: string;
  officialLanguage: string;
  supportedLanguages: string[];
  taxLabel: string;
  officialPortalLabel: string;
  officialPortalUrl: string;
  availabilityStatus: string;
  introduction: string;
  complianceNotes: string;
  popularTasks: string[];
  faqs: Array<{ q: string; a: string }>;
  seoTitle: string;
  seoDescription: string;
  isPriority: boolean;
  isIndexable: boolean;
  isActive: boolean;
  researchVerifiedAt: string;
}

export interface IntlRegion {
  id: number;
  countrySlug: string;
  slug: string;
  name: string;
  regionType: string;
  officialPortalUrl: string;
  availabilityStatus: string;
  onlineReadinessNote: string;
}

export interface IntlCategory {
  id: number;
  slug: string;
  code: string;
  name: string;
  shortName: string;
  description: string;
  iconKey: string;
  regulatedNotice: string;
  requiresLicensedCheck: boolean;
  serviceCount?: number;
}

export interface IntlService {
  id: number;
  slug: string;
  title: string;
  displayTitle?: string;
  categorySlug: string;
  subcategory: string;
  summary: string;
  displaySummary?: string;
  problemSolved: string;
  howWeAssist: string;
  customerTypes: string[];
  deliveryType: string;
  pricingModel: string;
  remoteAvailable: boolean;
  requiresLicense: boolean;
  licenseLabel: string;
  disclaimer: string;
  requirements: string[];
  processSteps: string[];
  deliverables: string[];
  faqs: Array<{ q: string; a: string }>;
  keywords: string[];
  isFeatured: boolean;
  isAvailable: boolean;
  countryAvailability?: string;
  availabilityStatus?: string;
  officialPortalLabel?: string;
  officialPortalUrl?: string;
  requiresLocalLicense?: boolean;
  licenseAuthority?: string;
  isLocalized?: boolean;
}

export interface IntlPackage {
  id: number;
  slug: string;
  countrySlug: string;
  categorySlug: string;
  name: string;
  pricingModel: string;
  currency: string;
  priceAmount: string | null;
  billingCycle: string;
  summary: string;
  inclusions: string[];
  exclusions: string[];
  turnaroundNote: string;
}

export interface IntlResearchSource {
  id: number;
  countrySlug: string;
  categorySlug: string;
  sourceName: string;
  officialUrl: string;
  verificationStatus: string;
  lastCheckedAt: string;
  demandNotes: string;
}

const INTL_ICON_MAP: Record<string, LucideIcon> = {
  Landmark,
  Plane,
  Building2,
  Briefcase,
  GraduationCap,
  Megaphone,
  Laptop,
  Calculator,
  HeartPulse,
  Scale,
  Home,
  ShoppingBag,
  Languages,
  Users,
  Globe,
};

export function getIntlCategoryIcon(key: string): LucideIcon {
  return INTL_ICON_MAP[key] || Globe;
}

export const REGION_GROUP_TABS = [
  { key: 'all', label: 'All Markets' },
  { key: 'priority', label: 'Priority' },
  { key: 'europe', label: 'Europe' },
  { key: 'asia', label: 'Asia' },
  { key: 'africa', label: 'Africa' },
  { key: 'latin_america', label: 'Latin America' },
] as const;

export const CUSTOMER_TYPE_OPTIONS = [
  { key: '', label: 'All customer types' },
  { key: 'individual', label: 'Individuals' },
  { key: 'entrepreneur', label: 'Entrepreneurs' },
  { key: 'company', label: 'Companies / SMEs' },
  { key: 'student', label: 'Students' },
  { key: 'immigrant', label: 'Immigrants & Expats' },
  { key: 'family', label: 'Families' },
  { key: 'nonprofit', label: 'Nonprofits / NGOs' },
] as const;

export function formatAvailability(status: string): { label: string; cls: string } {
  switch (status) {
    case 'available':
      return { label: 'Available', cls: 'text-emerald-800' };
    case 'partial':
      return { label: 'Partial / Remote', cls: 'text-[#1E4E8C]' };
    case 'unavailable':
      return { label: 'Unavailable', cls: 'text-red-800' };
    default:
      return { label: 'Awaiting Verification', cls: 'text-[#86652C]' };
  }
}

export function formatIntlDelivery(val: string): string {
  const m: Record<string, string> = {
    administrative_guidance: 'Guided Assistance',
    document_prep: 'Document Preparation',
    licensed_professional_required: 'Licensed Specialist Required',
    translation: 'Translation & Localization',
    official_submission_support: 'Submission Support',
    referral_only: 'Referral Network',
  };
  return m[val] || val.replace(/_/g, ' ');
}

export function formatIntlPricing(val: string): string {
  const m: Record<string, string> = {
    fixed_price: 'Fixed Price',
    hourly: 'Hourly Rate',
    consultation: 'Consultation Fee',
    document_based: 'Per Document',
    monthly_retainer: 'Monthly Retainer',
    annual_agreement: 'Annual Agreement',
    corporate_contract: 'Corporate Contract',
    subscription_bundle: 'Subscription Bundle',
    urgent_priority: 'Priority / Urgent',
    multi_service_bundle: 'Multi-Service Bundle',
    custom_quote: 'Custom Quote',
  };
  return m[val] || val.replace(/_/g, ' ');
}

export function applyIntlSeo(opts: {
  title: string;
  description: string;
  canonicalPath?: string;
  hreflang?: string;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}): () => void {
  const prevTitle = document.title;
  document.title = opts.title;

  let metaDesc = document.querySelector<HTMLMetaElement>('meta[name="description"]');
  const prevDesc = metaDesc?.content ?? '';
  if (!metaDesc) {
    metaDesc = document.createElement('meta');
    metaDesc.name = 'description';
    document.head.appendChild(metaDesc);
  }
  metaDesc.content = opts.description;

  const injectedNodes: Element[] = [];

  if (opts.canonicalPath) {
    const cleanPath = opts.canonicalPath.replace(/^\/#/, '') || '/';
    let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'canonical';
      document.head.appendChild(link);
      injectedNodes.push(link);
    }
    link.href = `${window.location.origin}${cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`}`;
  }
  if (opts.hreflang) {
    const alt = document.createElement('link');
    alt.rel = 'alternate';
    alt.hreflang = opts.hreflang;
    alt.href = window.location.href;
    document.head.appendChild(alt);
    injectedNodes.push(alt);
  }
  if (opts.jsonLd) {
    const prev = document.getElementById('bhg-intl-seo-jsonld');
    prev?.remove();
    const script = document.createElement('script');
    script.id = 'bhg-intl-seo-jsonld';
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(opts.jsonLd);
    document.head.appendChild(script);
    injectedNodes.push(script);
  }

  return () => {
    document.title = prevTitle;
    if (metaDesc && prevDesc) metaDesc.content = prevDesc;
    for (const node of injectedNodes) node.remove();
  };
}
