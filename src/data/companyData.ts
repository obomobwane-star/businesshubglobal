import { SITE_CONFIG } from '../config/siteConfig';
import type {
  ContractModelId,
  FaqItem,
  IndustryItem,
  PortfolioProject,
  PricingPackage,
  TestimonialItem,
} from '../types';

export const TRUST_PILLARS = [
  {
    value: '18',
    label: 'Integrated Divisions',
    detail: 'Software, growth, branding, advisory, IT, automation, and support under one contract.',
  },
  {
    value: '1',
    label: 'Accountable Partner',
    detail: 'Coordinated delivery through a single brief instead of managing disconnected vendors.',
  },
  {
    value: '4',
    label: 'Engagement Models',
    detail: 'One-time builds, monthly retainers, annual agreements, and custom enterprise teams.',
  },
  {
    value: 'Global',
    label: 'Remote Delivery Ready',
    detail: 'Structured digital workflows serving organizations, founders, and individuals worldwide.',
  },
];

export const WHY_CHOOSE_ITEMS = [
  {
    index: '01',
    title: 'Complete digital coverage without vendor sprawl',
    description:
      'Your website engineers, brand designers, ad strategists, and automation specialists operate from one shared brief—preventing conflicting messaging and missed handoffs.',
  },
  {
    index: '02',
    title: 'Clear deliverables and transparent scope',
    description:
      'Every project opens with written deliverables, realistic timelines, sample pricing benchmarks, and explicit ownership rights over your domains, ad accounts, and source files.',
  },
  {
    index: '03',
    title: 'Executive-grade design and technical standards',
    description:
      'We avoid cheap templates and short-term gimmicks. Every deliverable—from a company profile to a custom web application—is built to sustain institutional credibility.',
  },
  {
    index: '04',
    title: 'Architecture built to grow with your business',
    description:
      'Start with a focused Phase 1 website or single service packet today, then layer ongoing retainers, workflow automation, CRM pipelines, and enterprise portals when ready.',
  },
];

export const GROWTH_PROCESS = [
  {
    step: '01',
    title: 'Discovery & Audit',
    duration: 'Days 1–4',
    description:
      'We examine your goals, current digital footprint, target buyers, operational bottlenecks, and compliance requirements before quoting.',
  },
  {
    step: '02',
    title: 'Strategy & Scope',
    duration: 'Days 4–7',
    description:
      'You receive a clear service blueprint outlining deliverables, timeline milestones, ownership rules, and transparent fixed or retainer pricing.',
  },
  {
    step: '03',
    title: 'Build & Launch',
    duration: 'Scheduled Sprint',
    description:
      'Our division specialists execute design, engineering, campaigns, or documentation with structured review checkpoints before public release.',
  },
  {
    step: '04',
    title: 'Manage & Scale',
    duration: 'Ongoing Partnership',
    description:
      'For retainer and enterprise partners, we maintain infrastructure, monitor performance, refine campaigns, and support quarterly expansion.',
  },
];

export const INDUSTRIES: IndustryItem[] = [
  {
    id: 'smes-startups',
    name: 'SMEs & High-Growth Startups',
    summary: 'Launch-ready digital foundations combining entity setup, identity, web platforms, and customer acquisition.',
    challenges: 'Limited internal bandwidth and fragmented freelancers slowing market launch.',
    outcomes: 'Coordinated brand, website, email, and lead funnel ready to win institutional clients.',
    recommendedDivisionSlugs: ['business-setup-corporate-support', 'branding-creative-studio', 'web-software-development', 'advertising-customer-acquisition'],
  },
  {
    id: 'education-institutions',
    name: 'Schools, Colleges & Academic Institutions',
    summary: 'Structured institutional websites, admissions funnels, staff digital literacy, and research formatting guidance.',
    challenges: 'Outdated portals, manual admissions inquiries, and inconsistent departmental branding.',
    outcomes: 'Accessible institutional portals, streamlined inquiry forms, and trained faculty teams.',
    recommendedDivisionSlugs: ['web-software-development', 'digital-education-training', 'academic-professional-writing-support', 'events-corporate-promotion'],
  },
  {
    id: 'retail-ecommerce',
    name: 'Retail, Consumer Goods & E-Commerce',
    summary: 'Full storefront engineering, studio photography, payment setup, and social ad customer acquisition.',
    challenges: 'Inventory trapped in offline stores or unstructured DM ordering with weak repeat sales.',
    outcomes: 'Reliable online catalogs, WhatsApp Business workflows, and tracked advertising funnels.',
    recommendedDivisionSlugs: ['ecommerce-online-selling', 'graphic-design-photography-video', 'advertising-customer-acquisition', 'printing-business-materials'],
  },
  {
    id: 'corporate-enterprise',
    name: 'Corporate, Legal & Financial Practices',
    summary: 'Authority-driven corporate web presence, IT infrastructure, executive profiles, and bid readiness.',
    challenges: 'High trust thresholds requiring impeccable documents, secure email, and polished digital presence.',
    outcomes: 'Secure workspace infrastructure, tender-ready profiles, and consistent LinkedIn leadership.',
    recommendedDivisionSlugs: ['it-support-digital-infrastructure', 'branding-creative-studio', 'business-setup-corporate-support', 'research-business-intelligence'],
  },
  {
    id: 'healthcare-wellness',
    name: 'Healthcare Clinics & Professional Practices',
    summary: 'Appointment booking, automated reminders, reputation management, and accessible informational portals.',
    challenges: 'Missed phone inquiries, high no-show rates, and unmonitored online reviews.',
    outcomes: 'Frictionless booking flows, verified local search profiles, and automated patient reminders.',
    recommendedDivisionSlugs: ['web-software-development', 'business-automation-ai-solutions', 'online-reputation-management', 'virtual-business-assistance'],
  },
  {
    id: 'hospitality-events',
    name: 'Hospitality, Real Estate & Events',
    summary: 'Visual storytelling, event microsites, targeted campaigns, and high-touch inquiry management.',
    challenges: 'Long buyer consideration cycles needing crisp photography, fast follow-ups, and strong local visibility.',
    outcomes: 'Higher-intent booking inquiries backed by cohesive property and conference visuals.',
    recommendedDivisionSlugs: ['events-corporate-promotion', 'graphic-design-photography-video', 'advertising-customer-acquisition', 'digital-marketing-account-management'],
  },
  {
    id: 'ngos-public',
    name: 'NGOs, Associations & Public Programs',
    summary: 'Annual report design, research surveys, supplier compliance, digital training, and stakeholder portals.',
    challenges: 'Strict donor reporting, multi-stakeholder accessibility, and tender compliance deadlines.',
    outcomes: 'Clear impact publications, transparent survey intelligence, and reliable event promotion.',
    recommendedDivisionSlugs: ['research-business-intelligence', 'online-applications-digital-assistance', 'branding-creative-studio', 'digital-education-training'],
  },
  {
    id: 'individuals-professionals',
    name: 'Professionals, Founders & Applicants',
    summary: 'Executive CVs, academic editing guidance, online portal navigation, and personal brand websites.',
    challenges: 'Complex portal rules and competitive application stacks requiring precision and speed.',
    outcomes: 'Error-checked packets, polished career narratives, and confident digital submissions.',
    recommendedDivisionSlugs: ['online-applications-digital-assistance', 'academic-professional-writing-support', 'recruitment-career-services', 'web-software-development'],
  },
];

export const PORTFOLIO_PROJECTS: PortfolioProject[] = [
  {
    id: 'meridian-logistics-portal',
    title: 'Multi-Region Logistics Corporate Site & Quote Workflow',
    clientType: 'Freight & Supply Chain Group',
    category: 'Web & Software',
    divisionCode: 'A',
    year: '2026',
    summary: 'Corporate website architecture, structured lane quote intake, and enterprise email setup unifying three regional branches.',
    challenge: 'Prospective B2B shippers relied on scattered PDF brochures and unrouted emails, delaying commercial quotes by days.',
    solution: 'Replaced legacy brochures with a clear service site, interactive quote request workflow, SPF/DKIM email setup, and CRM handoff blueprint.',
    deliverables: ['Responsive corporate website', 'Structured freight quote form', 'Microsoft 365 email rollout', 'Executive company profile'],
    metrics: [
      { label: 'Quote Routing Time', value: 'Under 15 min', timeframe: 'Illustrative sample benchmark' },
      { label: 'Mobile Usability', value: '100% responsive', timeframe: 'Across target devices' },
    ],
    image: SITE_CONFIG.assets.softwareStudio,
    visualTone: 'navy',
    isDemoCaseStudy: true,
  },
  {
    id: 'kestrel-retail-launch',
    title: 'Omnichannel Home Goods Storefront & Studio Shoot',
    clientType: 'Consumer Lifestyle Brand',
    category: 'E-Commerce',
    divisionCode: 'H',
    year: '2026',
    summary: 'Complete online store launch combining commercial product photography, WhatsApp Business catalog, and Meta Ads setup.',
    challenge: 'Strong in-store foot traffic did not translate online due to inconsistent photos and manual order confirmations.',
    solution: 'Produced cohesive studio visuals, launched a structured product catalog with payment readiness, and connected paid social acquisition.',
    deliverables: ['Online store & checkout', '48 studio product photos', 'WhatsApp Business catalog', 'Conversion tracking setup'],
    metrics: [
      { label: 'Catalog SKUs Launched', value: '120+ items', timeframe: 'Illustrative 5-week sprint' },
      { label: 'Order Prep Steps', value: '-45% manual steps', timeframe: 'Illustrative workflow target' },
    ],
    image: SITE_CONFIG.assets.ecommerceSet,
    visualTone: 'slate',
    isDemoCaseStudy: true,
  },
  {
    id: 'alder-advisory-rebrand',
    title: 'Corporate Identity, Profile & Investor Deck System',
    clientType: 'Management Advisory Firm',
    category: 'Branding',
    divisionCode: 'D',
    year: '2026',
    summary: 'Full visual identity overhaul encompassing logotype, stationery suite, 28-page company profile, and pitch deck templates.',
    challenge: 'Rapid expansion into institutional contracts required a cohesive visual presence matching senior partner expertise.',
    solution: 'Engineered a disciplined navy, white, and brass identity system with print-ready collateral and editable presentation masters.',
    deliverables: ['Logo & identity manual', 'Stationery & business cards', '28-page company profile', 'Boardroom deck templates'],
    metrics: [
      { label: 'Core Deliverables', value: '14 brand assets', timeframe: 'Illustrative 3-week build' },
      { label: 'Bid Prep Turnaround', value: '3× faster', timeframe: 'Illustrative template reuse' },
    ],
    image: SITE_CONFIG.assets.brandingCraft,
    visualTone: 'brass',
    isDemoCaseStudy: true,
  },
  {
    id: 'horizon-academy-program',
    title: 'Staff Digital Productivity & AI Readiness Workshop',
    clientType: 'Regional Vocational College',
    category: 'Training',
    divisionCode: 'L',
    year: '2026',
    summary: 'Hands-on training cohort covering Microsoft Office reporting, cloud document collaboration, and safe AI productivity tools.',
    challenge: 'Administrative teams relied on fragmented desktop files and manual spreadsheet formatting across four departments.',
    solution: 'Delivered structured workshops pairing live cloud workspace setup with practical workbook exercises and security guidelines.',
    deliverables: ['Custom curriculum syllabus', '4 live cohort workshops', 'Shared cloud templates', 'Staff reference guides'],
    metrics: [
      { label: 'Workshop Modules', value: '8 sessions', timeframe: 'Illustrative 4-week cohort' },
      { label: 'Departments Aligned', value: '4 teams', timeframe: 'Illustrative rollout scope' },
    ],
    image: SITE_CONFIG.assets.digitalAcademy,
    visualTone: 'cobalt',
    isDemoCaseStudy: true,
  },
  {
    id: 'northgate-lead-automation',
    title: 'Lead Capture, Appointment & CRM Pipeline Automation',
    clientType: 'Private Dental & Wellness Group',
    category: 'Automation',
    divisionCode: 'K',
    year: '2026',
    summary: 'Connected web booking forms, automated appointment reminders, review requests, and weekly executive KPI summaries.',
    challenge: 'Reception staff manually confirmed every booking via phone, creating peak-hour bottlenecks and untracked ad leads.',
    solution: 'Implemented unified CRM lead routing, automated email/SMS confirmation workflows, and post-visit review invitation links.',
    deliverables: ['CRM pipeline architecture', 'Reminder workflow setup', 'Review request system', 'Weekly reporting sheet'],
    metrics: [
      { label: 'Manual Confirmations', value: 'Automated 24/7', timeframe: 'Illustrative system design' },
      { label: 'Channel Attribution', value: '100% tagged', timeframe: 'Illustrative tracking setup' },
    ],
    visualTone: 'navy',
    isDemoCaseStudy: true,
  },
  {
    id: 'crestline-market-brief',
    title: 'Regional Expansion Market Research & Launch Plan',
    clientType: 'Commercial Services Holding',
    category: 'Advisory',
    divisionCode: 'R',
    year: '2026',
    summary: 'Competitor benchmarking, customer survey synthesis, and structured business plan preparing entry into two adjacent cities.',
    challenge: 'Leadership needed objective pricing ranges and buyer preference evidence before committing multi-year lease investments.',
    solution: 'Executed secondary sector review, structured customer survey instrumentation, and synthesized a board-ready launch roadmap.',
    deliverables: ['Market research report', 'Competitor pricing matrix', 'Customer survey findings', '90-day launch plan'],
    metrics: [
      { label: 'Competitors Benchmarked', value: '12 firms', timeframe: 'Illustrative study scope' },
      { label: 'Report Length', value: '42 pages', timeframe: 'Illustrative deliverable' },
    ],
    visualTone: 'slate',
    isDemoCaseStudy: true,
  },
];

export const CONTRACT_MODEL_TABS: Array<{ id: ContractModelId; label: string; subtitle: string }> = [
  { id: 'one-time', label: 'One-Time Projects', subtitle: 'Fixed deliverables with defined timelines' },
  { id: 'monthly', label: 'Monthly Contracts', subtitle: 'Continuous growth, IT, or virtual support' },
  { id: 'annual', label: 'Annual Agreements', subtitle: 'Priority SLA and predictable yearly budgeting' },
  { id: 'enterprise', label: 'Enterprise & Outsourcing', subtitle: 'Your dedicated external digital department' },
];

export const PRICING_PACKAGES: PricingPackage[] = [
  {
    id: 'startup-launch-kit',
    name: 'Digital Foundation Sprint',
    model: 'one-time',
    audience: 'New businesses, solo consultants, and rebrands',
    samplePrice: '$1,250',
    billingNote: 'Editable sample estimate · One-time project',
    description: 'Establish a credible corporate identity, responsive website, and professional email infrastructure ready for clients.',
    features: [
      'Logo suite & concise brand style guide',
      '5-page responsive business website',
      'Domain, SSL & business email setup assistance',
      'Inquiry form & WhatsApp click-to-chat setup',
      'Basic search metadata & launch handover guide',
    ],
    slaNote: 'Typical delivery: 3–4 weeks from approved brief',
    ctaLabel: 'Request Foundation Quote',
  },
  {
    id: 'commerce-build',
    name: 'Growth Website / Store Build',
    model: 'one-time',
    audience: 'Retailers, institutions, and lead-focused SMEs',
    samplePrice: '$2,600',
    billingNote: 'Editable sample estimate · One-time project',
    description: 'Conversion-focused multi-page website, school portal, booking engine, or online store with payment readiness.',
    highlighted: true,
    features: [
      'Up to 12 custom-designed pages or store catalog setup',
      'Booking system or e-commerce checkout integration',
      'Company profile PDF aligned with site identity',
      'GA4 & ad conversion tracking readiness',
      '30-day post-launch support & staff walkthrough',
    ],
    slaNote: 'Typical delivery: 4–6 weeks from approved brief',
    ctaLabel: 'Request Build Quote',
  },
  {
    id: 'executive-advisory-pack',
    name: 'Business Setup & Advisory Pack',
    model: 'one-time',
    audience: 'Founders preparing funding, tenders, or launches',
    samplePrice: '$950',
    billingNote: 'Editable sample estimate · One-time project',
    description: 'Structured commercial documentation combining market research, company profile, and investor-ready narrative.',
    features: [
      'Competitor overview & target market brief',
      'Structured business plan or tender profile',
      '12–15 slide executive pitch deck design',
      'Two structured stakeholder revision rounds',
    ],
    slaNote: 'Typical delivery: 2–3 weeks from intake',
    ctaLabel: 'Request Advisory Quote',
  },
  {
    id: 'monthly-presence',
    name: 'Digital Presence Retainer',
    model: 'monthly',
    audience: 'Growing companies needing consistent visibility',
    samplePrice: '$650 / mo',
    billingNote: 'Editable sample estimate · Billed monthly',
    description: 'Ongoing social media management, routine website updates, and monthly performance reviews without full-time overhead.',
    features: [
      'Management of 2 priority social channels',
      'Monthly content calendar & publishing cadence',
      'Routine website edits & security backups',
      'Monthly audience & engagement summary report',
    ],
    slaNote: '3-month initial term recommended for momentum',
    ctaLabel: 'Discuss Monthly Plan',
  },
  {
    id: 'monthly-growth',
    name: 'Growth & Acquisition Retainer',
    model: 'monthly',
    audience: 'Active sales organizations and e-commerce brands',
    samplePrice: '$1,450 / mo',
    billingNote: 'Editable sample estimate · Ad spend billed separately',
    description: 'Integrated social management, paid advertising execution, creative testing, and conversion reporting.',
    highlighted: true,
    features: [
      'Management of up to 4 social channels + community triage',
      'Meta or Google Search Ads campaign management',
      'Fresh monthly ad creatives & reel cutdowns',
      'Bi-weekly lead-tracking & optimization reviews',
      'Dedicated account coordinator',
    ],
    slaNote: 'Priority 1-business-day response standard',
    ctaLabel: 'Discuss Growth Retainer',
  },
  {
    id: 'monthly-ops-support',
    name: 'IT & Virtual Operations Retainer',
    model: 'monthly',
    audience: 'Busy executives, clinics, and remote offices',
    samplePrice: '$850 / mo',
    billingNote: 'Editable sample estimate · Billed monthly',
    description: 'Combined remote IT maintenance, backup verification, cloud workspace administration, and executive admin hours.',
    features: [
      'Microsoft 365 / Google Workspace admin assistance',
      'Website uptime, updates & backup verification',
      'Structured virtual assistance hour block',
      'Monthly task & system hygiene summary',
    ],
    slaNote: 'Remote support during business hours worldwide',
    ctaLabel: 'Discuss Support Plan',
  },
  {
    id: 'annual-partner',
    name: 'Annual Digital Partner',
    model: 'annual',
    audience: 'Established organizations seeking predictable yearly budgeting',
    samplePrice: '$14,800 / yr',
    billingNote: 'Editable sample estimate · Annual agreement (approx. 15% planning discount)',
    description: 'Year-round stewardship uniting website maintenance, brand updates, quarterly strategy reviews, and priority access across all 18 divisions.',
    highlighted: true,
    features: [
      'Dedicated partner lead & quarterly executive reviews',
      'Continuous website maintenance, security & backups',
      'Ongoing digital marketing & quarterly campaign sprints',
      'Preferred rates on extra shoots, printing & custom builds',
      'Priority scheduling for urgent tenders & corporate docs',
    ],
    slaNote: 'Formal service-level agreement (SLA) & annual roadmap',
    ctaLabel: 'Request Annual Proposal',
  },
  {
    id: 'annual-institutional',
    name: 'Institutional & Campus Care',
    model: 'annual',
    audience: 'Schools, associations, clinics, and NGOs',
    samplePrice: '$9,600 / yr',
    billingNote: 'Editable sample estimate · Annual agreement',
    description: 'Structured yearly maintenance for institutional portals, event communications, staff training workshops, and annual reports.',
    features: [
      'Portal updates, admission pages & security care',
      'Annual report or institutional profile layout refresh',
      '2 scheduled staff digital-literacy workshops per year',
      'Reputation & business profile oversight',
    ],
    slaNote: 'Aligned to academic or fiscal-year calendars',
    ctaLabel: 'Request Institutional Quote',
  },
  {
    id: 'enterprise-outsourcing',
    name: 'Outsourced Digital Department',
    model: 'enterprise',
    audience: 'Mid-market & international firms outsourcing full digital ops',
    samplePrice: 'Custom Quote',
    billingNote: 'Tailored SLA, staffing mix & governance',
    description: 'Replace fragmented agencies and expensive full-time hiring cycles with a coordinated BusinessHub multi-disciplinary squad covering software, marketing, design, IT, and automation.',
    highlighted: true,
    features: [
      'Cross-division pod across engineering, creative, growth & ops',
      'Custom CRM, automation & business intelligence roadmaps',
      'Dedicated account director & executive reporting cadence',
      'NDA, data governance & Phase 2 portal integration readiness',
      'Flexible quarterly scope rebalancing as priorities shift',
    ],
    slaNote: 'Custom enterprise SLA and phased onboarding plan',
    ctaLabel: 'Schedule Executive Consultation',
  },
];

export const TESTIMONIALS_DEMO: TestimonialItem[] = [
  {
    id: 'demo-1',
    quote:
      'Bringing our website rebuild, company profile, and Google Workspace rollout under one partner removed weeks of vendor coordination before our institutional pitch cycle.',
    name: 'Daniel Mwangi',
    role: 'Managing Director',
    organization: 'Sample Logistics Partner (Illustrative)',
    divisionLabel: 'Divisions A, D & J',
    outcome: 'Unified brand and quote workflow launched in 5 weeks',
    isDemoContent: true,
  },
  {
    id: 'demo-2',
    quote:
      'Instead of hiring three separate freelancers for product photos, store setup, and ads, BusinessHub mapped the full sequence and tracked inquiries transparently from day one.',
    name: 'Amina Hassan',
    role: 'Founder',
    organization: 'Sample Retail Brand (Illustrative)',
    divisionLabel: 'Divisions C, H & I',
    outcome: 'Full catalog, checkout, and ad tracking launched together',
    isDemoContent: true,
  },
  {
    id: 'demo-3',
    quote:
      'Their structured approach to tender documents, staff Office training, and portal updates gave our operations team predictable turnaround times every quarter.',
    name: 'Claire Bennett',
    role: 'Operations Lead',
    organization: 'Sample Educational Trust (Illustrative)',
    divisionLabel: 'Divisions F, L & O',
    outcome: 'Faster tender readiness and standardized team files',
    isDemoContent: true,
  },
];

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-1',
    category: 'General',
    question: 'What makes BusinessHub Global different from a single-service agency?',
    answer:
      'Most providers handle only a website, or only social posts, or only corporate documents—leaving clients to bridge the gaps themselves. BusinessHub Global operates 18 coordinated divisions under one roof so strategy, software, design, marketing, IT, and administrative support reinforce each other.',
  },
  {
    id: 'faq-2',
    category: 'General',
    question: 'Do you work with individuals as well as companies and institutions?',
    answer:
      'Yes. While our core focus serves businesses, startups, schools, NGOs, and enterprise partners, dedicated divisions also assist individuals with CVs, academic editing and formatting guidance, portfolio websites, and online application navigation.',
  },
  {
    id: 'faq-3',
    category: 'Contracts & Pricing',
    question: 'Are the prices displayed on the website final?',
    answer:
      'No. All Phase 1 figures are clearly marked editable sample estimates designed to help with budgeting. Final quotes are issued in writing after a brief discovery review matching your exact scope, number of pages or deliverables, and timeline.',
  },
  {
    id: 'faq-4',
    category: 'Contracts & Pricing',
    question: 'Can we start with a single small project before committing to a monthly contract?',
    answer:
      'Yes. Many partners begin with a one-time build—such as a company profile, website, or WhatsApp Business setup—and later transition into a monthly retainer or annual agreement once they see our execution discipline.',
  },
  {
    id: 'faq-5',
    category: 'Delivery & Timelines',
    question: 'Who owns the website, domain name, ad accounts, and source files?',
    answer:
      'You do. We configure domains, hosting accounts, Google/Meta ad accounts, and cloud suites directly under your organization’s ownership, and deliver agreed source files upon final project completion.',
  },
  {
    id: 'faq-6',
    category: 'Delivery & Timelines',
    question: 'How does the Request a Quote submission work?',
    answer:
      'Every field is validated client-side and server-side, stored persistently in our PostgreSQL database with a reference receipt code, surfaced to administrators inside the Admin Console, and paired with a one-click WhatsApp handoff. Registered clients can also submit and track formal service requests directly inside the Client Portal.',
  },
  {
    id: 'faq-7',
    category: 'Academic & Advisory',
    question: 'What is your policy for academic writing support and government portals?',
    answer:
      'Academic support focuses strictly on ethical guidance, methodology structure, literature organization, proofreading, editing, and citation formatting—never replacing a researcher’s own scholarship. For government portals (such as KRA iTax or passport forms), we emphasize client-supervised sessions so sensitive credentials stay protected.',
  },
  {
    id: 'faq-8',
    category: 'Platform Roadmap',
    question: 'Is the Client Portal active?',
    answer:
      'Yes. Phase 2 is now live with authenticated accounts, role-based access control, service requests, quotations, contracts, project milestone tracking, private document uploads, messaging, invoices, and payment reconciliation records backed by PostgreSQL.',
  },
];

export const PLATFORM_ROADMAP = [
  {
    phase: 'Phase 1',
    status: 'Completed',
    title: 'Corporate Website & Service Foundation',
    items: [
      'Authoritative corporate site, responsive across devices',
      'Complete 18-division (A–R) service catalog & detail pages',
      'Industries, portfolio, pricing models, FAQ & contact pages',
      'Validated quote/inquiry intake with WhatsApp handoff',
    ],
  },
  {
    phase: 'Phase 2',
    status: 'Completed',
    title: 'Client Portal & Account Workspace',
    items: [
      'Authenticated client, staff & admin accounts with RBAC',
      'Service requests, quotations, contracts & milestone tracking',
      'Invoices, payment verification, private files & messaging',
      'Cloud SQL PostgreSQL & Firebase Authentication backend',
    ],
  },
  {
    phase: 'Phase 3',
    status: 'Completed',
    title: 'Enterprise Operations & Agency Control Center',
    items: [
      'Master Control Center with live DB KPIs & analytics charts',
      '18+ departments, 15-role RBAC & invite-only team onboarding',
      '13-stage projects, 8-status task boards, CRM & renewals',
      'Campaigns, creative studio, finance control, tickets & automations',
    ],
  },
  {
    phase: 'Phase 4',
    status: 'Current Release (Live)',
    title: 'AI & Business Growth Intelligence Platform',
    items: [
      'AI BI Center, Growth Assistant & Client AI Portal Assistant',
      'Content, SEO, Marketing Studio & catalog-grounded Proposals',
      'RAG Knowledge Copilot, Workflow approvals & PDF AI reports',
      'Honest OAuth ad/analytics statuses & Gemini quota governance',
    ],
  },
];
