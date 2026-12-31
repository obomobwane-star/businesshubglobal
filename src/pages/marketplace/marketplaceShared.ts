import {
  BookOpen,
  Briefcase,
  Building2,
  Calculator,
  Car,
  FileSpreadsheet,
  FileText,
  Globe,
  GraduationCap,
  HardHat,
  HeartPulse,
  IdCard,
  Landmark,
  Layers,
  Map as MapIcon,
  MapPin,
  Plane,
  Receipt,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sprout,
  UserCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface MarketplaceCategory {
  id: number;
  slug: string;
  name: string;
  shortName: string;
  sectorGroup: string;
  description: string;
  iconKey: string;
  requiresComplianceNote: boolean;
  sortOrder: number;
  serviceCount?: number;
}

export interface MarketplaceCounty {
  id: number;
  code: string;
  slug: string;
  name: string;
  region: string;
  officialPortalUrl: string;
  servicesOffered: string[];
  onlineReadinessNote: string;
  researchVerifiedAt: string;
  isActive: boolean;
}

export interface MarketplaceService {
  id: number;
  slug: string;
  title: string;
  categorySlug: string;
  subcategory: string;
  summary: string;
  problemSolved: string;
  howWeAssist: string;
  requirements: string[];
  processSteps: string[];
  deliverables: string[];
  officialLinks: Array<{ label: string; url: string }>;
  faqs: Array<{ q: string; a: string }>;
  relatedSlugs: string[];
  seoTitle: string;
  seoDescription: string;
  keywords: string[];
  pricingModel: string;
  serviceFeeAmount: string | null;
  govFeeNote: string;
  currency: string;
  deliveryType: string;
  requiresLicense: boolean;
  licenseLabel: string;
  disclaimer: string;
  countyScope: string;
  availableCounties: string[];
  isFeatured: boolean;
  isAvailable: boolean;
  researchVerifiedAt: string;
  sortOrder: number;
}

export interface MarketplaceProvider {
  id: number;
  providerRef: string;
  fullName: string;
  businessName: string;
  providerType: string;
  categorySlug: string;
  specialty: string;
  bio?: string;
  qualifications?: string;
  licenseReference?: string;
  portfolioUrl?: string;
  countiesServed: string[];
  languages?: string[];
  pricingNote: string;
  consultationAvailable?: boolean;
  availabilityStatus: string;
  verificationStatus: string;
  isPublic?: boolean;
}

export interface MarketplaceReview {
  id: number;
  authorName: string;
  rating: number;
  comment: string;
  isVerifiedPurchase: boolean;
  createdAt: string;
}

export const ICON_MAP: Record<string, LucideIcon> = {
  Landmark,
  IdCard,
  Plane,
  ShieldCheck,
  Briefcase,
  Receipt,
  Calculator,
  Building2,
  FileSpreadsheet,
  GraduationCap,
  BookOpen,
  UserCheck,
  Car,
  MapPin,
  HeartPulse,
  Map: MapIcon,
  Sprout,
  Users,
  HardHat,
  Smartphone,
  FileText,
  Globe,
  Sparkles,
  Layers,
};

export function getCategoryIcon(iconKey: string): LucideIcon {
  return ICON_MAP[iconKey] || Layers;
}

export const SECTOR_GROUPS = [
  { key: 'all', label: 'All Sectors' },
  { key: 'government', label: 'Government & Civic' },
  { key: 'tax_finance', label: 'Tax & Accounting' },
  { key: 'business', label: 'Business & Tenders' },
  { key: 'education_career', label: 'Education & Careers' },
  { key: 'property_transport', label: 'NTSA & Property' },
  { key: 'tech_creative', label: 'M-Pesa, Web & AI' },
  { key: 'specialized', label: 'Agri, NGO & Construction' },
] as const;

export const KENYA_REGIONS = [
  'all',
  'Nairobi',
  'Coast',
  'Central',
  'Eastern',
  'North Eastern',
  'Rift Valley',
  'Western',
  'Nyanza',
] as const;

export function formatPricingModel(model: string): string {
  const map: Record<string, string> = {
    fixed_price: 'Fixed Fee',
    custom_quote: 'Custom Quote',
    hourly_consultation: 'Hourly Consultation',
    project_based: 'Project-Based',
    monthly_retainer: 'Monthly Retainer',
    subscription: 'Subscription',
    professional_booking: 'Professional Booking',
    referral_service: 'Referral Service',
    guided_assistance: 'Guided Assistance',
    done_for_you: 'Done-For-You Prep',
  };
  return map[model] || model.replace(/_/g, ' ');
}

export function formatDeliveryType(delivery: string): string {
  const map: Record<string, string> = {
    administrative_guidance: 'Guided Assistance',
    done_for_you: 'Done-For-You Service',
    licensed_professional_required: 'Licensed Specialist Required',
    referral_only: 'Referral Network',
  };
  return map[delivery] || delivery.replace(/_/g, ' ');
}

export function formatProviderType(type: string): string {
  const map: Record<string, string> = {
    employee: 'BusinessHub Staff',
    contractor: 'Contracted Specialist',
    independent_pro: 'Independent Professional',
    referral_partner: 'Referral Partner',
  };
  return map[type] || type.replace(/_/g, ' ');
}

export function formatServiceFee(svc: {
  serviceFeeAmount?: string | null;
  currency?: string;
  pricingModel: string;
}): string {
  if (svc.serviceFeeAmount !== null && svc.serviceFeeAmount !== undefined && Number(svc.serviceFeeAmount) > 0) {
    const formatted = Number(svc.serviceFeeAmount).toLocaleString(undefined, {
      maximumFractionDigits: 0,
    });
    return `${svc.currency || 'KES'} ${formatted}`;
  }
  return formatPricingModel(svc.pricingModel);
}

/**
 * Safely updates document.title, meta description, and optional JSON-LD structured data.
 */
export function applyPageSeo(opts: {
  title: string;
  description: string;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}): () => void {
  const prevTitle = document.title;
  document.title = opts.title;

  let metaDesc = document.querySelector<HTMLMetaElement>('meta[name="description"]');
  const prevDesc = metaDesc?.getAttribute('content') ?? '';
  if (!metaDesc) {
    metaDesc = document.createElement('meta');
    metaDesc.name = 'description';
    document.head.appendChild(metaDesc);
  }
  metaDesc.content = opts.description;

  const scriptId = 'bhg-kenya-seo-jsonld';
  const existing = document.getElementById(scriptId);
  if (existing) existing.remove();

  let injectedScript: HTMLScriptElement | null = null;
  if (opts.jsonLd) {
    injectedScript = document.createElement('script');
    injectedScript.id = scriptId;
    injectedScript.type = 'application/ld+json';
    injectedScript.textContent = JSON.stringify(opts.jsonLd);
    document.head.appendChild(injectedScript);
  }

  return () => {
    document.title = prevTitle;
    if (metaDesc && prevDesc) metaDesc.content = prevDesc;
    if (injectedScript) injectedScript.remove();
  };
}
