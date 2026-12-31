export type RoutePath =
  | '/'
  | '/about'
  | '/services'
  | '/industries'
  | '/portfolio'
  | '/pricing'
  | '/quote'
  | '/contact'
  | '/faq'
  | '/client-login';

export type ServiceDivisionCode =
  | 'A'
  | 'B'
  | 'C'
  | 'D'
  | 'E'
  | 'F'
  | 'G'
  | 'H'
  | 'I'
  | 'J'
  | 'K'
  | 'L'
  | 'M'
  | 'N'
  | 'O'
  | 'P'
  | 'Q'
  | 'R';

export type DivisionCluster =
  | 'Technology & Automation'
  | 'Growth & Advertising'
  | 'Brand, Media & Commerce'
  | 'Business, Advisory & Support'
  | 'Training & Career';

export interface SubServiceItem {
  id: string;
  name: string;
  summary: string;
  typicalDuration: string;
  pricingModel: 'Fixed Project' | 'Monthly Retainer' | 'Custom Quote' | 'Per Deliverable';
}

export interface ServiceDivision {
  code: ServiceDivisionCode;
  slug: string;
  name: string;
  shortName: string;
  cluster: DivisionCluster;
  tagline: string;
  description: string;
  image?: string;
  featured?: boolean;
  estimatedDuration: string;
  pricingModel: string;
  startingSampleRate: string;
  idealFor: string[];
  features: string[];
  deliverables: string[];
  subServices: SubServiceItem[];
  faq: Array<{ question: string; answer: string }>;
}

export interface IndustryItem {
  id: string;
  name: string;
  summary: string;
  challenges: string;
  outcomes: string;
  recommendedDivisionSlugs: string[];
}

export interface PortfolioProject {
  id: string;
  title: string;
  clientType: string;
  category: string;
  divisionCode: ServiceDivisionCode;
  year: string;
  summary: string;
  challenge: string;
  solution: string;
  deliverables: string[];
  metrics: Array<{ label: string; value: string; timeframe: string }>;
  image?: string;
  visualTone: 'navy' | 'cobalt' | 'slate' | 'brass';
  isDemoCaseStudy: boolean;
}

export type ContractModelId = 'one-time' | 'monthly' | 'annual' | 'enterprise';

export interface PricingPackage {
  id: string;
  name: string;
  model: ContractModelId;
  audience: string;
  samplePrice: string;
  billingNote: string;
  description: string;
  highlighted?: boolean;
  features: string[];
  slaNote: string;
  ctaLabel: string;
}

export interface TestimonialItem {
  id: string;
  quote: string;
  name: string;
  role: string;
  organization: string;
  divisionLabel: string;
  outcome: string;
  isDemoContent: true;
}

export interface FaqItem {
  id: string;
  category:
    | 'General'
    | 'Contracts & Pricing'
    | 'Delivery & Timelines'
    | 'Academic & Advisory'
    | 'Platform Roadmap';
  question: string;
  answer: string;
}

export interface InquiryPayload {
  type: 'service_quote' | 'general_contact' | 'consultation' | 'portal_waitlist';
  clientName: string;
  companyName?: string;
  email: string;
  phone?: string;
  serviceCategory?: string;
  specificService?: string;
  contractModel?: string;
  budgetRange?: string;
  preferredTimeline?: string;
  projectDescription: string;
  additionalRequirements?: string;
}

export interface InquiryRecord extends InquiryPayload {
  id: string;
  referenceCode: string;
  receivedAt: string;
  status: 'received_preview';
}

/* Phase 2 / Phase 3 Architectural Extension Interfaces (unused in Phase 1 runtime) */
export interface FutureClientAccount {
  uid: string;
  email: string;
  organizationName: string;
  role: 'client_admin' | 'client_member' | 'staff' | 'super_admin';
  activeContractIds: string[];
}
