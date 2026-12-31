/**
 * Central configurable company settings.
 * Update placeholder contact fields before going live on your custom domain.
 */
export const SITE_CONFIG = {
  companyName: 'BusinessHub Global',
  shortMark: 'BusinessHub',
  tagline: 'Your Complete Digital Business Partner.',
  heroHeadline: 'We build, manage, and grow digital businesses worldwide.',
  heroDescription:
    'One accountable partner for web engineering, growth marketing, corporate branding, business registration guidance, online application assistance, and enterprise digital operations.',
  isConfiguredPlaceholderContact: true,
  contact: {
    email: 'hello@businesshubglobal.example',
    partnershipsEmail: 'contracts@businesshubglobal.example',
    phoneDisplay: '+254 (0) 700 000 000 (Placeholder)',
    whatsappNumber: '254700000000', // Digits only, international format — replace before launch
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
    heroHq: '/src/assets/images/luxury_hero_global_1798719580284.jpg',
    softwareStudio: '/src/assets/images/luxury_engineering_studio_1798719581459.jpg',
    brandingCraft: '/src/assets/images/luxury_global_commerce_1798719581895.jpg',
    strategyRoom: '/src/assets/images/luxury_advisory_boardroom_1798719580724.jpg',
    ecommerceSet: '/src/assets/images/luxury_global_commerce_1798719581895.jpg',
    digitalAcademy: '/src/assets/images/luxury_workspace_portal_1798719580833.jpg',
    workspacePortal: '/src/assets/images/luxury_workspace_portal_1798719580833.jpg',
  },
  notices: {
    pricingDisclaimer:
      'Displayed prices are editable sample planning estimates. Final pricing is confirmed after discovery and written scope approval.',
    demoProofDisclaimer:
      'Case study illustrations shown here are clearly marked planning examples until verified client publications are supplied.',
    intakeModeNotice:
      'Requests are validated and stored securely in our database with a unique tracking reference. Outbound email notifications activate once SMTP credentials are configured.',
  },
} as const;

export function buildWhatsAppUrl(message: string): string {
  const digits = SITE_CONFIG.contact.whatsappNumber.replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
