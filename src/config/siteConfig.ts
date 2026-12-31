/**
 * Central configurable company settings.
 * Update these placeholders before deploying to production.
 */
export const SITE_CONFIG = {
  companyName: 'BusinessHub Global',
  shortMark: 'BusinessHub',
  tagline: 'Your Complete Digital Business Partner.',
  heroHeadline: 'We Build, Manage & Grow Your Digital Business.',
  heroDescription:
    'BusinessHub Global brings software engineering, digital marketing, corporate branding, business setup, automation, IT support, and professional online services together under one coordinated partner.',
  isConfiguredPlaceholderContact: true,
  contact: {
    email: 'hello@businesshubglobal.example',
    partnershipsEmail: 'contracts@businesshubglobal.example',
    phoneDisplay: '+254 (0) 700 000 000 (Placeholder)',
    whatsappNumber: '254700000000', // Digits only, international format — replace with live number
    officeLabel: 'Global Remote Operations · Nairobi & International Desk (Configurable)',
    hours: 'Monday – Saturday, 08:00 – 18:00 EAT (Remote Support Worldwide)',
  },
  social: [
    { label: 'LinkedIn', href: 'https://linkedin.com' },
    { label: 'Instagram', href: 'https://instagram.com' },
    { label: 'Facebook', href: 'https://facebook.com' },
    { label: 'X / Twitter', href: 'https://x.com' },
    { label: 'YouTube', href: 'https://youtube.com' },
  ],
  assets: {
    heroHq: '/src/assets/images/hero_corporate_hq_1798714902750.jpg',
    softwareStudio: '/src/assets/images/division_software_studio_1798714902723.jpg',
    brandingCraft: '/src/assets/images/division_branding_craft_1798714902762.jpg',
    strategyRoom: '/src/assets/images/division_strategy_room_1798714903151.jpg',
    ecommerceSet: '/src/assets/images/division_ecommerce_set_1798714904328.jpg',
    digitalAcademy: '/src/assets/images/division_digital_academy_1798714904494.jpg',
  },
  notices: {
    pricingDisclaimer:
      'Displayed prices are editable sample estimates for Phase 1 planning. Final project pricing is confirmed after discovery and written scope approval.',
    demoProofDisclaimer:
      'Testimonials and case study figures shown below are clearly labeled illustrative demo entries until verified client publications are supplied.',
    intakeModeNotice:
      'Inquiries submitted here are validated and saved securely to our database with a tracking reference. Outbound email alerts activate once SMTP credentials are configured.',
  },
} as const;

export function buildWhatsAppUrl(message: string): string {
  const digits = SITE_CONFIG.contact.whatsappNumber.replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
