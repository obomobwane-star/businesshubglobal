import { and, asc, count, desc, eq, ilike, ne, or } from 'drizzle-orm';
import { Router, type Request, type Response } from 'express';
import {
  INTL_CATEGORIES,
  INTL_COUNTRIES,
  INTL_COUNTRY_SERVICES,
  INTL_REGIONS,
  INTL_RESEARCH_SOURCES,
  INTL_SERVICE_PACKAGES,
  INTL_SERVICES,
} from '../../data/internationalMarketplaceSeed.ts';
import { SERVICE_DIVISIONS } from '../../data/servicesData.ts';
import { db, isDatabaseConfigured } from '../../db/index.ts';
import {
  crmLeads,
  intlCategories,
  intlCountries,
  intlCountryServices,
  intlDisputes,
  intlRegions,
  intlRequests,
  intlResearchSources,
  intlServicePackages,
  intlServices,
  marketplaceProviders,
  profiles,
  serviceRequests,
} from '../../db/schema.ts';
import { adminAuth } from '../../lib/firebase-admin.ts';
import { requireAuth, type AuthRequest, type ProfileRow } from '../../middleware/auth.ts';
import {
  isGeminiConfigured,
  parseJsonObjectSafe,
  runAiText,
  sanitizeUntrustedContext,
} from '../aiProvider.ts';
import {
  cleanText,
  handleRouteError,
  makeRef,
  notifyAdmins,
  parsePositiveInt,
  recordAuditLog,
  safeUrl,
} from '../helpers.ts';
import { requirePermission } from '../rbac.ts';

export const internationalRouter = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[+\d\s().-]{7,24}$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SENSITIVE_CRED_RE =
  /\b(password|passwd|pin\s*number|mpesa\s*pin|otp\s*code|cvv|secret\s*key|ssn\s*[:=])\s*[:=]?\s*\S+/i;

const ALLOWED_AVAIL_STATUSES = new Set([
  'available',
  'partial',
  'awaiting_verification',
  'unavailable',
]);

const ALLOWED_REGION_GROUPS = new Set([
  'priority',
  'europe',
  'asia',
  'africa',
  'latin_america',
  'other',
]);

const ALLOWED_REQUEST_STATUSES = new Set([
  'draft',
  'submitted',
  'awaiting_review',
  'awaiting_documents',
  'quoted',
  'awaiting_customer_approval',
  'awaiting_payment',
  'assigned',
  'in_progress',
  'pending_customer_action',
  'pending_official_authority',
  'under_review',
  'revision_requested',
  'completed',
  'cancelled',
  'disputed',
]);

const ALLOWED_CUSTOMER_TYPES = new Set([
  'individual',
  'entrepreneur',
  'company',
  'student',
  'immigrant',
  'family',
  'nonprofit',
]);

const ALLOWED_URGENCY = new Set(['standard', 'priority', 'urgent']);

const ALLOWED_DELIVERY = new Set([
  'administrative_guidance',
  'document_prep',
  'licensed_professional_required',
  'translation',
  'official_submission_support',
  'referral_only',
]);

const ALLOWED_PRICING_MODELS = new Set([
  'fixed_price',
  'hourly',
  'consultation',
  'document_based',
  'monthly_retainer',
  'annual_agreement',
  'corporate_contract',
  'subscription_bundle',
  'urgent_priority',
  'multi_service_bundle',
  'custom_quote',
]);

// Rate limit helper
const intlRateMap = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = intlRateMap.get(key);
  if (!entry || now > entry.resetAt) {
    intlRateMap.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }
  entry.count += 1;
  return entry.count > max;
}

function sanitizeSlug(raw: unknown): string {
  const cleaned = cleanText(raw, 100)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return SLUG_RE.test(cleaned) ? cleaned : '';
}

function sanitizeStringArray(raw: unknown, maxItems = 20, maxLen = 240): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((v) => cleanText(v, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

async function tryResolveOptionalProfile(req: Request): Promise<ProfileRow | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const [row] = await db.select().from(profiles).where(eq(profiles.uid, decoded.uid));
    return row && row.isActive ? row : null;
  } catch {
    return null;
  }
}

/**
 * Idempotent International Services Marketplace seeder.
 * Preserves existing admin edits unless forceUpdate = true.
 */
export async function seedInternationalMarketplace(options?: { forceUpdate?: boolean }) {
  const forceUpdate = options?.forceUpdate === true;

  // 1. Categories A–N
  for (const cat of INTL_CATEGORIES) {
    if (forceUpdate) {
      await db
        .insert(intlCategories)
        .values({ ...cat, isActive: true })
        .onConflictDoUpdate({
          target: intlCategories.slug,
          set: {
            code: cat.code,
            name: cat.name,
            shortName: cat.shortName,
            description: cat.description,
            iconKey: cat.iconKey,
            regulatedNotice: cat.regulatedNotice,
            requiresLicensedCheck: cat.requiresLicensedCheck,
            sortOrder: cat.sortOrder,
            updatedAt: new Date(),
          },
        });
    } else {
      await db
        .insert(intlCategories)
        .values({ ...cat, isActive: true })
        .onConflictDoNothing({ target: intlCategories.slug });
    }
  }

  // 2. Countries (69 markets + worldwide hub)
  for (const cnt of INTL_COUNTRIES) {
    const payload = {
      slug: cnt.slug,
      isoCode: cnt.isoCode,
      name: cnt.name,
      regionGroup: cnt.regionGroup,
      subregion: cnt.subregion,
      defaultCurrency: cnt.defaultCurrency,
      currencySymbol: cnt.currencySymbol,
      defaultLocale: cnt.defaultLocale,
      spellingVariant: cnt.spellingVariant,
      timeZone: cnt.timeZone,
      officialLanguage: cnt.officialLanguage,
      supportedLanguages: cnt.supportedLanguages,
      taxLabel: cnt.taxLabel,
      officialPortalLabel: cnt.officialPortalLabel,
      officialPortalUrl: cnt.officialPortalUrl,
      availabilityStatus: cnt.availabilityStatus,
      introduction: cnt.introduction,
      complianceNotes: cnt.complianceNotes,
      popularTasks: cnt.popularTasks,
      faqs: cnt.faqs,
      seoTitle: `${cnt.name} Online Services & Admin Support | BusinessHub Global`,
      seoDescription: cnt.introduction.slice(0, 160),
      isPriority: Boolean(cnt.isPriority),
      isIndexable: cnt.availabilityStatus === 'available' || cnt.availabilityStatus === 'partial',
      isActive: true,
      researchVerifiedAt: '2026-12-31',
      sortOrder: cnt.sortOrder,
    };

    if (forceUpdate) {
      await db
        .insert(intlCountries)
        .values(payload)
        .onConflictDoUpdate({
          target: intlCountries.slug,
          set: { ...payload, updatedAt: new Date() },
        });
    } else {
      await db
        .insert(intlCountries)
        .values(payload)
        .onConflictDoNothing({ target: intlCountries.slug });
    }
  }

  // 3. Sub-regions (avoid duplicates by checking existing pairs)
  const existingRegions = await db
    .select({ countrySlug: intlRegions.countrySlug, slug: intlRegions.slug })
    .from(intlRegions);
  const regionSet = new Set(existingRegions.map((r) => `${r.countrySlug}:${r.slug}`));
  for (const reg of INTL_REGIONS) {
    const key = `${reg.countrySlug}:${reg.slug}`;
    if (!regionSet.has(key)) {
      await db.insert(intlRegions).values({ ...reg, isActive: true });
      regionSet.add(key);
    }
  }

  // 4. Master Services (35 services across A–N)
  for (const svc of INTL_SERVICES) {
    const payload = {
      slug: svc.slug,
      title: svc.title,
      categorySlug: svc.categorySlug,
      subcategory: svc.subcategory,
      summary: svc.summary,
      problemSolved: svc.problemSolved,
      howWeAssist: svc.howWeAssist,
      customerTypes: svc.customerTypes,
      deliveryType: svc.deliveryType,
      pricingModel: svc.pricingModel,
      remoteAvailable: svc.remoteAvailable,
      requiresLicense: svc.requiresLicense,
      licenseLabel: svc.licenseLabel,
      disclaimer: svc.disclaimer,
      requirements: svc.requirements,
      processSteps: svc.processSteps,
      deliverables: svc.deliverables,
      faqs: svc.faqs,
      keywords: svc.keywords,
      seoTitle: `${svc.title} | BusinessHub Global`,
      seoDescription: svc.summary.slice(0, 160),
      isFeatured: Boolean(svc.isFeatured),
      isAvailable: true,
      sortOrder: svc.sortOrder,
    };

    if (forceUpdate) {
      await db
        .insert(intlServices)
        .values(payload)
        .onConflictDoUpdate({
          target: intlServices.slug,
          set: { ...payload, updatedAt: new Date() },
        });
    } else {
      await db
        .insert(intlServices)
        .values(payload)
        .onConflictDoNothing({ target: intlServices.slug });
    }
  }

  // 5. Country-Service Overrides (avoid duplicates)
  const existingCs = await db
    .select({ id: intlCountryServices.id, countrySlug: intlCountryServices.countrySlug, serviceSlug: intlCountryServices.serviceSlug })
    .from(intlCountryServices);
  const csMap = new Map(existingCs.map((r) => [`${r.countrySlug}:${r.serviceSlug}`, r.id]));
  for (const cs of INTL_COUNTRY_SERVICES) {
    const key = `${cs.countrySlug}:${cs.serviceSlug}`;
    const existingId = csMap.get(key);
    if (!existingId) {
      await db.insert(intlCountryServices).values({
        countrySlug: cs.countrySlug,
        serviceSlug: cs.serviceSlug,
        availabilityStatus: cs.availabilityStatus,
        localTitle: cs.localTitle,
        localSummary: cs.localSummary,
        officialPortalLabel: cs.officialPortalLabel,
        officialPortalUrl: cs.officialPortalUrl,
        currency: cs.currency,
        requiresLocalLicense: Boolean(cs.requiresLocalLicense),
        licenseAuthority: cs.licenseAuthority || '',
        localDisclaimer: cs.localDisclaimer || '',
        localRequirements: cs.localRequirements || [],
        researchVerifiedAt: '2026-12-31',
      });
    } else if (forceUpdate) {
      await db
        .update(intlCountryServices)
        .set({
          availabilityStatus: cs.availabilityStatus,
          localTitle: cs.localTitle,
          localSummary: cs.localSummary,
          officialPortalLabel: cs.officialPortalLabel,
          officialPortalUrl: cs.officialPortalUrl,
          currency: cs.currency,
          requiresLocalLicense: Boolean(cs.requiresLocalLicense),
          licenseAuthority: cs.licenseAuthority || '',
          updatedAt: new Date(),
        })
        .where(eq(intlCountryServices.id, existingId));
    }
  }

  // 6. Packages
  for (const pkg of INTL_SERVICE_PACKAGES) {
    await db
      .insert(intlServicePackages)
      .values({ ...pkg, isActive: true })
      .onConflictDoNothing({ target: intlServicePackages.slug });
  }

  // 7. Research Sources (avoid duplicates)
  const existingSources = await db
    .select({ countrySlug: intlResearchSources.countrySlug, officialUrl: intlResearchSources.officialUrl })
    .from(intlResearchSources);
  const srcSet = new Set(existingSources.map((r) => `${r.countrySlug}:${r.officialUrl}`));
  for (const src of INTL_RESEARCH_SOURCES) {
    const key = `${src.countrySlug}:${src.officialUrl}`;
    if (!srcSet.has(key)) {
      await db.insert(intlResearchSources).values({
        ...src,
        lastCheckedAt: '2026-12-31',
      });
      srcSet.add(key);
    }
  }

  return {
    categories: INTL_CATEGORIES.length,
    countries: INTL_COUNTRIES.length,
    regions: INTL_REGIONS.length,
    services: INTL_SERVICES.length,
    countryOverrides: INTL_COUNTRY_SERVICES.length,
    packages: INTL_SERVICE_PACKAGES.length,
    researchSources: INTL_RESEARCH_SOURCES.length,
  };
}

export async function seedInternationalMarketplaceIfEmpty() {
  if (!isDatabaseConfigured) {
    return;
  }
  try {
    const [[cntRow], [svcRow]] = await Promise.all([
      db.select({ value: count() }).from(intlCountries),
      db.select({ value: count() }).from(intlServices),
    ]);
    if ((cntRow?.value ?? 0) < INTL_COUNTRIES.length || (svcRow?.value ?? 0) === 0) {
      const res = await seedInternationalMarketplace({ forceUpdate: false });
      console.log(
        `International Marketplace synced: ${res.countries} countries, ${res.categories} categories, ${res.services} services, ${res.researchSources} official sources.`
      );
    }
  } catch (err) {
    console.error('International Marketplace startup seed check failed:', err);
  }
}

function xmlEscape(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function generateSitemapXml(baseUrl: string): Promise<string> {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const [countries, services] = await Promise.all([
    db
      .select({ slug: intlCountries.slug, updatedAt: intlCountries.updatedAt })
      .from(intlCountries)
      .where(and(eq(intlCountries.isActive, true), eq(intlCountries.isIndexable, true))),
    db
      .select({ slug: intlServices.slug, updatedAt: intlServices.updatedAt })
      .from(intlServices)
      .where(eq(intlServices.isAvailable, true)),
  ]);

  const staticPaths = [
    '/',
    '/services',
    '/industries',
    '/portfolio',
    '/pricing',
    '/about',
    '/contact',
    '/faq',
    '/request-service',
    '/global',
    '/global/countries',
    '/kenya',
    '/kenya/counties',
    '/kenya/providers',
  ];

  const urls: string[] = [];
  for (const p of staticPaths) {
    urls.push(`<url><loc>${xmlEscape(cleanBase + p)}</loc></url>`);
  }
  for (const div of SERVICE_DIVISIONS) {
    urls.push(`<url><loc>${xmlEscape(`${cleanBase}/services/${div.slug}`)}</loc></url>`);
  }
  for (const c of countries) {
    const mod = c.updatedAt ? new Date(c.updatedAt).toISOString().slice(0, 10) : '';
    urls.push(
      `<url><loc>${xmlEscape(`${cleanBase}/global/${c.slug}`)}</loc>${mod ? `<lastmod>${mod}</lastmod>` : ''}</url>`
    );
  }
  for (const s of services) {
    const mod = s.updatedAt ? new Date(s.updatedAt).toISOString().slice(0, 10) : '';
    urls.push(
      `<url><loc>${xmlEscape(`${cleanBase}/global/service/${s.slug}`)}</loc>${mod ? `<lastmod>${mod}</lastmod>` : ''}</url>`
    );
  }

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`;
}

// =============================================================================
// PUBLIC INTERNATIONAL MARKETPLACE ROUTES
// =============================================================================

internationalRouter.get('/overview', async (_req: Request, res: Response) => {
  try {
    const [allCountries, [catRow], [svcRow], [pkgRow], [srcRow], [provRow], featuredServices] =
      await Promise.all([
        db
          .select({
            slug: intlCountries.slug,
            name: intlCountries.name,
            isoCode: intlCountries.isoCode,
            regionGroup: intlCountries.regionGroup,
            availabilityStatus: intlCountries.availabilityStatus,
            defaultCurrency: intlCountries.defaultCurrency,
            isPriority: intlCountries.isPriority,
          })
          .from(intlCountries)
          .where(eq(intlCountries.isActive, true))
          .orderBy(asc(intlCountries.sortOrder)),
        db.select({ value: count() }).from(intlCategories).where(eq(intlCategories.isActive, true)),
        db.select({ value: count() }).from(intlServices).where(eq(intlServices.isAvailable, true)),
        db.select({ value: count() }).from(intlServicePackages).where(eq(intlServicePackages.isActive, true)),
        db
          .select({ value: count() })
          .from(intlResearchSources)
          .where(eq(intlResearchSources.verificationStatus, 'verified')),
        db
          .select({ value: count() })
          .from(marketplaceProviders)
          .where(
            and(
              eq(marketplaceProviders.isPublic, true),
              eq(marketplaceProviders.verificationStatus, 'verified')
            )
          ),
        db
          .select()
          .from(intlServices)
          .where(and(eq(intlServices.isAvailable, true), eq(intlServices.isFeatured, true)))
          .orderBy(asc(intlServices.sortOrder))
          .limit(9),
      ]);

    const availableCountries = allCountries.filter((c) => c.availabilityStatus === 'available').length;
    const partialCountries = allCountries.filter((c) => c.availabilityStatus === 'partial').length;
    const priorityCountries = allCountries.filter((c) => c.isPriority);

    res.json({
      stats: {
        totalCountries: allCountries.length,
        availableCountries,
        partialCountries,
        categories: Number(catRow?.value ?? 0),
        services: Number(svcRow?.value ?? 0),
        packages: Number(pkgRow?.value ?? 0),
        verifiedSources: Number(srcRow?.value ?? 0),
        verifiedProviders: Number(provRow?.value ?? 0),
      },
      aiConfigured: isGeminiConfigured(),
      priorityCountries,
      featuredServices,
    });
  } catch (err) {
    handleRouteError(res, 'GET /api/intl/overview', err);
  }
});

internationalRouter.get('/countries', async (req: Request, res: Response) => {
  try {
    const region = cleanText(req.query.region, 40);
    const status = cleanText(req.query.status, 40);
    const q = cleanText(req.query.q, 80);

    const conditions = [eq(intlCountries.isActive, true)];
    if (region && region !== 'all' && ALLOWED_REGION_GROUPS.has(region)) {
      conditions.push(eq(intlCountries.regionGroup, region));
    }
    if (status && status !== 'all' && ALLOWED_AVAIL_STATUSES.has(status)) {
      conditions.push(eq(intlCountries.availabilityStatus, status));
    }
    if (q) {
      const pattern = `%${q}%`;
      const cond = or(
        ilike(intlCountries.name, pattern),
        ilike(intlCountries.isoCode, pattern),
        ilike(intlCountries.subregion, pattern)
      );
      if (cond) conditions.push(cond);
    }

    const countries = await db
      .select()
      .from(intlCountries)
      .where(and(...conditions))
      .orderBy(asc(intlCountries.sortOrder), asc(intlCountries.name));

    res.json({ countries });
  } catch (err) {
    handleRouteError(res, 'GET /api/intl/countries', err);
  }
});

internationalRouter.get('/countries/:slug', async (req: Request, res: Response) => {
  try {
    const slug = cleanText(req.params.slug, 100);
    const [country] = await db
      .select()
      .from(intlCountries)
      .where(and(eq(intlCountries.slug, slug), eq(intlCountries.isActive, true)));
    if (!country) {
      res.status(404).json({ error: 'Country not found.' });
      return;
    }

    const [regions, overrides, allServices, sources, packages, providers, categories] = await Promise.all([
      db
        .select()
        .from(intlRegions)
        .where(and(eq(intlRegions.countrySlug, slug), eq(intlRegions.isActive, true)))
        .orderBy(asc(intlRegions.name)),
      db.select().from(intlCountryServices).where(eq(intlCountryServices.countrySlug, slug)),
      db
        .select()
        .from(intlServices)
        .where(eq(intlServices.isAvailable, true))
        .orderBy(desc(intlServices.isFeatured), asc(intlServices.sortOrder)),
      db
        .select()
        .from(intlResearchSources)
        .where(eq(intlResearchSources.countrySlug, slug))
        .orderBy(asc(intlResearchSources.sourceName)),
      db
        .select()
        .from(intlServicePackages)
        .where(
          and(
            eq(intlServicePackages.isActive, true),
            or(eq(intlServicePackages.countrySlug, slug), eq(intlServicePackages.countrySlug, 'worldwide'))
          )
        )
        .orderBy(asc(intlServicePackages.sortOrder)),
      db
        .select({
          id: marketplaceProviders.id,
          providerRef: marketplaceProviders.providerRef,
          fullName: marketplaceProviders.fullName,
          businessName: marketplaceProviders.businessName,
          providerType: marketplaceProviders.providerType,
          categorySlug: marketplaceProviders.categorySlug,
          specialty: marketplaceProviders.specialty,
          countiesServed: marketplaceProviders.countiesServed,
          pricingNote: marketplaceProviders.pricingNote,
          verificationStatus: marketplaceProviders.verificationStatus,
        })
        .from(marketplaceProviders)
        .where(
          and(
            eq(marketplaceProviders.isPublic, true),
            ne(marketplaceProviders.verificationStatus, 'suspended')
          )
        ),
      db.select().from(intlCategories).where(eq(intlCategories.isActive, true)).orderBy(asc(intlCategories.sortOrder)),
    ]);

    const overrideMap = new Map(overrides.map((o) => [o.serviceSlug, o]));
    const localizedServices = overrides
      .map((ov) => {
        const base = allServices.find((s) => s.slug === ov.serviceSlug);
        if (!base) return null;
        return {
          ...base,
          displayTitle: ov.localTitle || base.title,
          displaySummary: ov.localSummary || base.summary,
          availabilityStatus: ov.availabilityStatus,
          officialPortalLabel: ov.officialPortalLabel || country.officialPortalLabel,
          officialPortalUrl: ov.officialPortalUrl || country.officialPortalUrl,
          currency: ov.currency || country.defaultCurrency,
          requiresLocalLicense: ov.requiresLocalLicense || base.requiresLicense,
          licenseAuthority: ov.licenseAuthority || base.licenseLabel,
          isLocalized: true,
        };
      })
      .filter(Boolean);

    const remoteServices = allServices
      .filter((s) => s.remoteAvailable && !overrideMap.has(s.slug))
      .map((s) => ({
        ...s,
        displayTitle: s.title,
        displaySummary: s.summary,
        availabilityStatus: s.requiresLicense ? 'partial' : country.availabilityStatus === 'unavailable' ? 'unavailable' : 'available',
        officialPortalLabel: country.officialPortalLabel,
        officialPortalUrl: country.officialPortalUrl,
        currency: country.defaultCurrency,
        requiresLocalLicense: s.requiresLicense,
        licenseAuthority: s.licenseLabel,
        isLocalized: false,
      }));

    res.json({
      country,
      regions,
      categories,
      localizedServices,
      remoteServices,
      researchSources: sources,
      packages,
      providers,
    });
  } catch (err) {
    handleRouteError(res, 'GET /api/intl/countries/:slug', err);
  }
});

internationalRouter.get('/categories', async (_req: Request, res: Response) => {
  try {
    const [categories, counts] = await Promise.all([
      db.select().from(intlCategories).where(eq(intlCategories.isActive, true)).orderBy(asc(intlCategories.sortOrder)),
      db
        .select({ categorySlug: intlServices.categorySlug, total: count() })
        .from(intlServices)
        .where(eq(intlServices.isAvailable, true))
        .groupBy(intlServices.categorySlug),
    ]);
    const map = new Map(counts.map((c) => [c.categorySlug, Number(c.total)]));
    res.json({
      categories: categories.map((c) => ({ ...c, serviceCount: map.get(c.slug) ?? 0 })),
    });
  } catch (err) {
    handleRouteError(res, 'GET /api/intl/categories', err);
  }
});

internationalRouter.get('/services', async (req: Request, res: Response) => {
  try {
    const q = cleanText(req.query.q, 140);
    const category = cleanText(req.query.category, 80);
    const country = cleanText(req.query.country, 80);
    const customerType = cleanText(req.query.customerType, 40);
    const deliveryType = cleanText(req.query.deliveryType, 60);
    const pricingModel = cleanText(req.query.pricingModel, 60);
    const remoteOnly = req.query.remoteOnly === 'true';

    const conditions = [eq(intlServices.isAvailable, true)];
    if (category) conditions.push(eq(intlServices.categorySlug, category));
    if (deliveryType && ALLOWED_DELIVERY.has(deliveryType)) {
      conditions.push(eq(intlServices.deliveryType, deliveryType));
    }
    if (pricingModel && ALLOWED_PRICING_MODELS.has(pricingModel)) {
      conditions.push(eq(intlServices.pricingModel, pricingModel));
    }
    if (remoteOnly) conditions.push(eq(intlServices.remoteAvailable, true));

    if (q) {
      const pattern = `%${q}%`;
      const searchCond = or(
        ilike(intlServices.title, pattern),
        ilike(intlServices.summary, pattern),
        ilike(intlServices.subcategory, pattern),
        ilike(intlServices.problemSolved, pattern)
      );
      if (searchCond) conditions.push(searchCond);
    }

    let rows = await db
      .select()
      .from(intlServices)
      .where(and(...conditions))
      .orderBy(desc(intlServices.isFeatured), asc(intlServices.sortOrder));

    if (customerType && ALLOWED_CUSTOMER_TYPES.has(customerType)) {
      rows = rows.filter((s) => Array.isArray(s.customerTypes) && s.customerTypes.includes(customerType));
    }

    let overrideMap = new Map<string, typeof intlCountryServices.$inferSelect>();
    if (country && country !== 'worldwide') {
      const overrides = await db
        .select()
        .from(intlCountryServices)
        .where(eq(intlCountryServices.countrySlug, country));
      overrideMap = new Map(overrides.map((o) => [o.serviceSlug, o]));
    }

    const enriched = rows.map((s) => {
      const ov = overrideMap.get(s.slug);
      return {
        ...s,
        displayTitle: ov?.localTitle || s.title,
        displaySummary: ov?.localSummary || s.summary,
        countryAvailability: ov?.availabilityStatus || (s.remoteAvailable ? 'available' : 'awaiting_verification'),
        officialPortalUrl: ov?.officialPortalUrl || '',
        officialPortalLabel: ov?.officialPortalLabel || '',
      };
    });

    res.json({ services: enriched });
  } catch (err) {
    handleRouteError(res, 'GET /api/intl/services', err);
  }
});

internationalRouter.get('/services/:slug', async (req: Request, res: Response) => {
  try {
    const slug = cleanText(req.params.slug, 140);
    const countrySlug = cleanText(req.query.country, 80);

    const [service] = await db
      .select()
      .from(intlServices)
      .where(and(eq(intlServices.slug, slug), eq(intlServices.isAvailable, true)));
    if (!service) {
      res.status(404).json({ error: 'Service not found.' });
      return;
    }

    const [[category], countryOverrides, related, packages] = await Promise.all([
      db.select().from(intlCategories).where(eq(intlCategories.slug, service.categorySlug)),
      db.select().from(intlCountryServices).where(eq(intlCountryServices.serviceSlug, slug)),
      db
        .select({
          id: intlServices.id,
          slug: intlServices.slug,
          title: intlServices.title,
          summary: intlServices.summary,
          deliveryType: intlServices.deliveryType,
        })
        .from(intlServices)
        .where(
          and(
            eq(intlServices.categorySlug, service.categorySlug),
            eq(intlServices.isAvailable, true),
            ne(intlServices.slug, slug)
          )
        )
        .limit(4),
      db
        .select()
        .from(intlServicePackages)
        .where(
          and(
            eq(intlServicePackages.isActive, true),
            or(eq(intlServicePackages.categorySlug, service.categorySlug), eq(intlServicePackages.countrySlug, 'worldwide'))
          )
        )
        .limit(4),
    ]);

    const activeOverride = countrySlug
      ? countryOverrides.find((o) => o.countrySlug === countrySlug) ?? null
      : null;

    res.json({
      service,
      category: category ?? null,
      activeOverride,
      countryOverrides,
      relatedServices: related,
      packages,
    });
  } catch (err) {
    handleRouteError(res, 'GET /api/intl/services/:slug', err);
  }
});

internationalRouter.get('/packages', async (req: Request, res: Response) => {
  try {
    const country = cleanText(req.query.country, 80);
    const packages = await db
      .select()
      .from(intlServicePackages)
      .where(
        country && country !== 'all'
          ? and(
              eq(intlServicePackages.isActive, true),
              or(eq(intlServicePackages.countrySlug, country), eq(intlServicePackages.countrySlug, 'worldwide'))
            )
          : eq(intlServicePackages.isActive, true)
      )
      .orderBy(asc(intlServicePackages.sortOrder));
    res.json({ packages });
  } catch (err) {
    handleRouteError(res, 'GET /api/intl/packages', err);
  }
});

// Country-aware AI Service Matching
internationalRouter.post('/ai-match', async (req: Request, res: Response) => {
  const clientIp = req.ip || 'unknown';
  if (checkRateLimit(`intl-ai:${clientIp}`, 20, 10 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many matching requests. Please wait a minute and try again.' });
    return;
  }

  try {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const query = cleanText(body.query, 700);
    const selectedCountrySlug = cleanText(body.countrySlug, 80);

    if (query.length < 4) {
      res.status(400).json({ error: 'Please describe what you need help with.' });
      return;
    }
    if (SENSITIVE_CRED_RE.test(query)) {
      res.status(400).json({
        error: 'For your safety, never enter passwords, PINs, OTP codes, or government login details.',
      });
      return;
    }

    const [countries, services, overrides] = await Promise.all([
      db.select().from(intlCountries).where(eq(intlCountries.isActive, true)),
      db.select().from(intlServices).where(eq(intlServices.isAvailable, true)),
      db.select().from(intlCountryServices),
    ]);

    const qLower = query.toLowerCase();
    // Auto-detect country mentioned in query if not explicitly chosen
    let matchedCountry = selectedCountrySlug
      ? countries.find((c) => c.slug === selectedCountrySlug) ?? null
      : null;
    if (!matchedCountry) {
      matchedCountry =
        countries.find((c) => c.slug !== 'worldwide' && qLower.includes(c.name.toLowerCase())) ??
        (qLower.includes(' uk') || qLower.startsWith('uk ') || qLower.includes('britain')
          ? countries.find((c) => c.slug === 'united-kingdom') ?? null
          : null) ??
        (qLower.includes('usa') || qLower.includes('u.s.') || qLower.includes('america')
          ? countries.find((c) => c.slug === 'united-states') ?? null
          : null) ??
        (qLower.includes('uae') || qLower.includes('dubai')
          ? countries.find((c) => c.slug === 'uae') ?? null
          : null);
    }

    const stopWords = new Set(['help', 'need', 'want', 'with', 'find', 'someone', 'apply', 'register', 'the', 'and', 'for', 'my', 'to', 'in', 'a', 'an', 'of']);
    const tokens = qLower
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2 && !stopWords.has(t));

    const scored = services
      .map((s) => {
        const kwText = Array.isArray(s.keywords) ? s.keywords.join(' ').toLowerCase() : '';
        const hay = `${s.title} ${s.summary} ${s.subcategory} ${s.categorySlug} ${kwText}`.toLowerCase();
        let score = 0;
        for (const t of tokens) {
          if (s.title.toLowerCase().includes(t)) score += 6;
          else if (kwText.includes(t)) score += 5;
          else if (hay.includes(t)) score += 2;
        }
        return { service: s, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);

    const candidates = scored.length > 0 ? scored.map((x) => x.service) : services.slice(0, 5);
    const countryOverrides = matchedCountry
      ? overrides.filter((o) => o.countrySlug === matchedCountry!.slug)
      : [];

    const fallback = (note: string) => ({
      aiMode: 'catalog_match_only' as const,
      configured: isGeminiConfigured(),
      note,
      detectedCountry: matchedCountry
        ? {
            slug: matchedCountry.slug,
            name: matchedCountry.name,
            currency: matchedCountry.defaultCurrency,
            officialPortalLabel: matchedCountry.officialPortalLabel,
            officialPortalUrl: matchedCountry.officialPortalUrl,
            availabilityStatus: matchedCountry.availabilityStatus,
          }
        : null,
      summary:
        scored.length > 0
          ? `Matched ${scored.length} international service${scored.length === 1 ? '' : 's'}${matchedCountry ? ` for ${matchedCountry.name}` : ''}.`
          : `Browse our 14 international service categories or submit a custom request for ${matchedCountry?.name || 'your country'}.`,
      recommendedServices: candidates.slice(0, 5).map((s) => ({
        slug: s.slug,
        title: s.title,
        summary: s.summary,
        deliveryType: s.deliveryType,
        requiresLicense: s.requiresLicense,
      })),
      checklist: candidates[0]?.requirements?.slice(0, 5) ?? [],
      followUpQuestions: [
        'Which country or city/state does this request apply to?',
        'Is this for an individual, entrepreneur, company, student, or family?',
      ],
      safetyNotice:
        'Never share passwords, MFA/OTP codes, or unredacted payment details. Regulated advice requires licensed specialists.',
    });

    if (!isGeminiConfigured()) {
      res.json(
        fallback(
          'Live AI guidance is unavailable because GEMINI_API_KEY is not configured. Showing verified PostgreSQL catalog matches.'
        )
      );
      return;
    }

    try {
      const systemInstruction = [
        'You are the BusinessHub Global International Service Matching Assistant.',
        'STRICT RULES:',
        '- Recommend ONLY service slugs present inside <catalog_services>.',
        '- NEVER invent URLs, government fees, approval timelines, eligibility decisions, or legal/tax/immigration advice.',
        '- Clearly state when a licensed professional (RCIC, MARA, attorney, CPA, sworn translator) is required.',
        '- Remind clients never to share passwords or MFA codes.',
        '- Respond ONLY with JSON:',
        '{ "summary": string, "recommendedSlugs": string[], "checklist": string[], "followUpQuestions": string[], "regulatedNote": string }',
      ].join('\n');

      const userPrompt = [
        sanitizeUntrustedContext('user_request', query, 700),
        sanitizeUntrustedContext(
          'detected_country',
          matchedCountry
            ? JSON.stringify({
                name: matchedCountry.name,
                portal: matchedCountry.officialPortalUrl,
                availability: matchedCountry.availabilityStatus,
                complianceNotes: matchedCountry.complianceNotes,
                overrides: countryOverrides.slice(0, 5).map((o) => ({
                  serviceSlug: o.serviceSlug,
                  localTitle: o.localTitle,
                  officialPortalUrl: o.officialPortalUrl,
                })),
              })
            : 'none',
          2500
        ),
        sanitizeUntrustedContext(
          'catalog_services',
          JSON.stringify(
            candidates.map((s) => ({
              slug: s.slug,
              title: s.title,
              category: s.categorySlug,
              summary: s.summary,
              requiresLicense: s.requiresLicense,
              licenseLabel: s.licenseLabel,
            }))
          ),
          5000
        ),
      ].join('\n\n');

      const aiRes = await runAiText({
        feature: 'client_assistant',
        systemInstruction,
        userPrompt,
      });

      const parsed = parseJsonObjectSafe<{
        summary?: string;
        recommendedSlugs?: unknown[];
        checklist?: unknown[];
        followUpQuestions?: unknown[];
        regulatedNote?: string;
      }>(aiRes.text);

      const allowed = new Map(candidates.map((s) => [s.slug, s]));
      const chosen = Array.isArray(parsed?.recommendedSlugs)
        ? parsed.recommendedSlugs
            .map((v) => String(v))
            .filter((slug) => allowed.has(slug))
            .slice(0, 5)
        : [];
      const finalMatches = chosen.length > 0 ? chosen.map((sl) => allowed.get(sl)!) : candidates.slice(0, 5);

      res.json({
        aiMode: 'gemini_live' as const,
        modelUsed: aiRes.model,
        configured: true,
        detectedCountry: matchedCountry
          ? {
              slug: matchedCountry.slug,
              name: matchedCountry.name,
              currency: matchedCountry.defaultCurrency,
              officialPortalLabel: matchedCountry.officialPortalLabel,
              officialPortalUrl: matchedCountry.officialPortalUrl,
              availabilityStatus: matchedCountry.availabilityStatus,
            }
          : null,
        summary: cleanText(parsed?.summary, 800) || `Matched ${finalMatches.length} relevant international services.`,
        recommendedServices: finalMatches.map((s) => ({
          slug: s.slug,
          title: s.title,
          summary: s.summary,
          deliveryType: s.deliveryType,
          requiresLicense: s.requiresLicense,
        })),
        checklist: sanitizeStringArray(parsed?.checklist, 8, 220),
        followUpQuestions: sanitizeStringArray(parsed?.followUpQuestions, 4, 220),
        regulatedNote: cleanText(parsed?.regulatedNote, 500),
        safetyNotice:
          'Never share passwords, MFA/OTP codes, or payment credentials. Regulated legal, immigration, tax, or medical decisions require licensed specialists.',
      });
    } catch {
      res.json(fallback('Live AI temporarily unavailable. Showing verified database catalog matches.'));
    }
  } catch (err) {
    handleRouteError(res, 'POST /api/intl/ai-match', err);
  }
});

// Universal International Service Request Intake
internationalRouter.post('/requests', async (req: Request, res: Response) => {
  const clientIp = req.ip || 'unknown';
  if (checkRateLimit(`intl-req:${clientIp}`, 20, 10 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many submissions. Please wait a few minutes.' });
    return;
  }

  try {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const countrySlug = cleanText(body.countrySlug, 80) || 'worldwide';
    const regionName = cleanText(body.regionName, 100);
    const serviceSlug = cleanText(body.serviceSlug, 120);
    const serviceTitle = cleanText(body.serviceTitle, 180) || 'International Digital Service Request';
    const packageSlug = cleanText(body.packageSlug, 120);
    const customerType = ALLOWED_CUSTOMER_TYPES.has(String(body.customerType))
      ? String(body.customerType)
      : 'individual';
    const preferredLanguage = cleanText(body.preferredLanguage, 40) || 'English';
    const preferredCurrency = cleanText(body.preferredCurrency, 8).toUpperCase() || 'USD';
    const urgency = ALLOWED_URGENCY.has(String(body.urgency)) ? String(body.urgency) : 'standard';
    const budgetNote = cleanText(body.budgetNote, 120);
    const customerName = cleanText(body.customerName, 120);
    const customerEmail = cleanText(body.customerEmail, 160).toLowerCase();
    const customerPhone = cleanText(body.customerPhone, 40);
    const description = cleanText(body.description, 3000);
    const consentAccepted = body.consentAccepted === true;

    const fieldErrors: Record<string, string> = {};
    if (customerName.length < 2) fieldErrors.customerName = 'Please enter your full name.';
    if (!EMAIL_RE.test(customerEmail)) fieldErrors.customerEmail = 'Please enter a valid email address.';
    if (customerPhone && !PHONE_RE.test(customerPhone)) fieldErrors.customerPhone = 'Invalid phone number.';
    if (description.length < 15) fieldErrors.description = 'Please describe your request (min 15 characters).';
    if (!consentAccepted) {
      fieldErrors.consentAccepted =
        'Please confirm you understand we are an independent platform and will not share passwords or OTPs.';
    }
    if (SENSITIVE_CRED_RE.test(description)) {
      fieldErrors.description =
        'For your security, remove any passwords, PINs, OTP codes, SSNs, or secret keys before submitting.';
    }
    if (Object.keys(fieldErrors).length > 0) {
      res.status(400).json({ error: 'Please review the highlighted fields.', fieldErrors });
      return;
    }

    const optionalProfile = await tryResolveOptionalProfile(req);
    const requestRef = makeRef('INTL');
    const leadRef = makeRef('LEAD');

    // Auto-create Phase 3 CRM Lead
    const [leadRow] = await db
      .insert(crmLeads)
      .values({
        leadRef,
        contactName: customerName,
        companyName: optionalProfile?.companyName || '',
        email: customerEmail,
        phone: customerPhone,
        source: 'international_marketplace',
        serviceInterest: `${serviceTitle} (${countrySlug})`,
        currency: preferredCurrency.slice(0, 5),
        segment: customerType === 'company' ? 'sme' : customerType === 'nonprofit' ? 'institutional' : 'individual',
        status: 'new_lead',
        notes: `International Request ${requestRef} | Country: ${countrySlug}${regionName ? ` (${regionName})` : ''} | Urgency: ${urgency} | Lang: ${preferredLanguage}\n${description.slice(0, 600)}`,
        convertedClientId: optionalProfile?.id ?? null,
      })
      .returning();

    let linkedSrId: number | null = null;
    if (optionalProfile) {
      const [srRow] = await db
        .insert(serviceRequests)
        .values({
          referenceCode: makeRef('SR'),
          clientId: optionalProfile.id,
          divisionName: 'International Marketplace',
          serviceName: `${serviceTitle} (${countrySlug})`,
          businessName: optionalProfile.companyName || '',
          description,
          budgetRange: budgetNote,
          status: 'submitted',
          adminNotes: `Linked from International Request ${requestRef}.`,
        })
        .returning();
      linkedSrId = srRow?.id ?? null;
    }

    const [created] = await db
      .insert(intlRequests)
      .values({
        requestRef,
        countrySlug,
        regionName,
        serviceSlug,
        serviceTitle,
        packageSlug,
        customerType,
        preferredLanguage,
        preferredCurrency: preferredCurrency.slice(0, 5),
        urgency,
        budgetNote,
        clientId: optionalProfile?.id ?? null,
        customerName,
        customerEmail,
        customerPhone,
        description,
        consentAccepted: true,
        consentTimestamp: new Date(),
        status: 'submitted',
        quotedCurrency: preferredCurrency.slice(0, 5),
        linkedCrmLeadId: leadRow?.id ?? null,
        linkedServiceRequestId: linkedSrId,
      })
      .returning();

    await notifyAdmins({
      type: 'intl_request',
      title: `New International Request: ${requestRef}`,
      body: `${customerName} (${countrySlug}) requested "${serviceTitle}".`,
      linkPath: '/admin/international-marketplace',
    });

    res.status(201).json({
      ok: true,
      request: {
        id: created.id,
        requestRef: created.requestRef,
        status: created.status,
        countrySlug: created.countrySlug,
        serviceTitle: created.serviceTitle,
        linkedToPortal: Boolean(linkedSrId),
      },
      message:
        'Request received and routed to our international desk. We will confirm scope, local availability, and quote before any work begins.',
    });
  } catch (err) {
    handleRouteError(res, 'POST /api/intl/requests', err);
  }
});

// =============================================================================
// AUTHENTICATED CLIENT ROUTES
// =============================================================================

internationalRouter.get('/my-requests', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const profile = req.profile!;
    const rows = await db
      .select()
      .from(intlRequests)
      .where(eq(intlRequests.clientId, profile.id))
      .orderBy(desc(intlRequests.createdAt));
    res.json({ requests: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/intl/my-requests', err);
  }
});

internationalRouter.post('/disputes', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const profile = req.profile!;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const requestId = parsePositiveInt(body.requestId);
    const reason = cleanText(body.reason, 180);
    const details = cleanText(body.details, 2000);
    if (!requestId || reason.length < 4 || details.length < 15) {
      res.status(400).json({ error: 'Valid request, reason, and details (min 15 chars) are required.' });
      return;
    }

    const [owned] = await db
      .select()
      .from(intlRequests)
      .where(and(eq(intlRequests.id, requestId), eq(intlRequests.clientId, profile.id)));
    if (!owned) {
      res.status(404).json({ error: 'Request not found for this account.' });
      return;
    }

    const [dispute] = await db
      .insert(intlDisputes)
      .values({
        disputeRef: makeRef('DSP'),
        requestId,
        openedBy: profile.id,
        reason,
        details,
        status: 'open',
      })
      .returning();

    await db
      .update(intlRequests)
      .set({ status: 'disputed', updatedAt: new Date() })
      .where(eq(intlRequests.id, requestId));

    res.status(201).json({ dispute });
  } catch (err) {
    handleRouteError(res, 'POST /api/intl/disputes', err);
  }
});

// =============================================================================
// ADMIN INTERNATIONAL MARKETPLACE ROUTES
// =============================================================================

internationalRouter.post(
  '/admin/seed',
  requireAuth,
  requirePermission('intl_marketplace.manage'),
  async (req: AuthRequest, res: Response) => {
    try {
      const forceUpdate = req.body?.forceUpdate === true;
      const result = await seedInternationalMarketplace({ forceUpdate });
      await recordAuditLog({
        actor: req.profile,
        action: 'intl_marketplace.seed',
        entityType: 'intl_catalog',
        details: { forceUpdate, ...result },
        ipAddress: req.ip,
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      handleRouteError(res, 'POST /api/intl/admin/seed', err);
    }
  }
);

internationalRouter.get(
  '/admin/countries',
  requireAuth,
  requirePermission('intl_marketplace.manage'),
  async (_req: AuthRequest, res: Response) => {
    try {
      const countries = await db.select().from(intlCountries).orderBy(asc(intlCountries.sortOrder), asc(intlCountries.name));
      res.json({ countries });
    } catch (err) {
      handleRouteError(res, 'GET /api/intl/admin/countries', err);
    }
  }
);

internationalRouter.post(
  '/admin/countries',
  requireAuth,
  requirePermission('intl_marketplace.manage'),
  async (req: AuthRequest, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const name = cleanText(body.name, 100);
      const slug = sanitizeSlug(body.slug || name);
      const isoCode = cleanText(body.isoCode, 4).toUpperCase();
      if (!name || !slug || isoCode.length < 2) {
        res.status(400).json({ error: 'Name, slug, and 2-letter ISO code are required.' });
        return;
      }
      const [created] = await db
        .insert(intlCountries)
        .values({
          slug,
          isoCode,
          name,
          regionGroup: ALLOWED_REGION_GROUPS.has(String(body.regionGroup)) ? String(body.regionGroup) : 'other',
          subregion: cleanText(body.subregion, 80),
          defaultCurrency: cleanText(body.defaultCurrency, 6).toUpperCase() || 'USD',
          currencySymbol: cleanText(body.currencySymbol, 6) || '$',
          timeZone: cleanText(body.timeZone, 60) || 'UTC',
          officialLanguage: cleanText(body.officialLanguage, 60) || 'English',
          officialPortalLabel: cleanText(body.officialPortalLabel, 100),
          officialPortalUrl: safeUrl(body.officialPortalUrl),
          availabilityStatus: ALLOWED_AVAIL_STATUSES.has(String(body.availabilityStatus))
            ? String(body.availabilityStatus)
            : 'awaiting_verification',
          introduction: cleanText(body.introduction, 1200),
          complianceNotes: cleanText(body.complianceNotes, 800),
          seoTitle: `${name} Online Services & Admin Support | BusinessHub Global`,
          seoDescription: cleanText(body.introduction, 160),
          isPriority: Boolean(body.isPriority),
          isIndexable: Boolean(body.isIndexable),
          isActive: true,
          researchVerifiedAt: new Date().toISOString().slice(0, 10),
        })
        .returning();
      res.status(201).json({ country: created });
    } catch (err) {
      handleRouteError(res, 'POST /api/intl/admin/countries', err);
    }
  }
);

internationalRouter.patch(
  '/admin/countries/:id',
  requireAuth,
  requirePermission('intl_marketplace.manage'),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid country ID.' });
        return;
      }
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const patch: Record<string, unknown> = { updatedAt: new Date() };
      if (body.availabilityStatus && ALLOWED_AVAIL_STATUSES.has(String(body.availabilityStatus))) {
        patch.availabilityStatus = String(body.availabilityStatus);
      }
      if (body.officialPortalLabel !== undefined) patch.officialPortalLabel = cleanText(body.officialPortalLabel, 100);
      if (body.officialPortalUrl !== undefined) patch.officialPortalUrl = safeUrl(body.officialPortalUrl);
      if (body.introduction !== undefined) patch.introduction = cleanText(body.introduction, 1500);
      if (body.complianceNotes !== undefined) patch.complianceNotes = cleanText(body.complianceNotes, 1000);
      if (body.defaultCurrency !== undefined) patch.defaultCurrency = cleanText(body.defaultCurrency, 6).toUpperCase();
      if (body.isIndexable !== undefined) patch.isIndexable = Boolean(body.isIndexable);
      if (body.isPriority !== undefined) patch.isPriority = Boolean(body.isPriority);
      if (body.isActive !== undefined) patch.isActive = Boolean(body.isActive);

      const [updated] = await db.update(intlCountries).set(patch).where(eq(intlCountries.id, id)).returning();
      if (!updated) {
        res.status(404).json({ error: 'Country not found.' });
        return;
      }
      await recordAuditLog({
        actor: req.profile,
        action: 'intl_marketplace.country.update',
        entityType: 'intl_countries',
        entityId: id,
        details: { country: updated.name, availabilityStatus: updated.availabilityStatus },
        ipAddress: req.ip,
      });
      res.json({ country: updated });
    } catch (err) {
      handleRouteError(res, 'PATCH /api/intl/admin/countries/:id', err);
    }
  }
);

internationalRouter.get(
  '/admin/services',
  requireAuth,
  requirePermission('intl_marketplace.manage'),
  async (_req: AuthRequest, res: Response) => {
    try {
      const [categories, services] = await Promise.all([
        db.select().from(intlCategories).orderBy(asc(intlCategories.sortOrder)),
        db.select().from(intlServices).orderBy(asc(intlServices.categorySlug), asc(intlServices.sortOrder)),
      ]);
      res.json({ categories, services });
    } catch (err) {
      handleRouteError(res, 'GET /api/intl/admin/services', err);
    }
  }
);

internationalRouter.post(
  '/admin/services',
  requireAuth,
  requirePermission('intl_marketplace.manage'),
  async (req: AuthRequest, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const title = cleanText(body.title, 180);
      const slug = sanitizeSlug(body.slug || title);
      const categorySlug = cleanText(body.categorySlug, 80);
      const summary = cleanText(body.summary, 600);
      if (!title || !slug || !categorySlug || !summary) {
        res.status(400).json({ error: 'Title, slug, category, and summary are required.' });
        return;
      }
      const [created] = await db
        .insert(intlServices)
        .values({
          slug,
          title,
          categorySlug,
          subcategory: cleanText(body.subcategory, 100),
          summary,
          deliveryType: ALLOWED_DELIVERY.has(String(body.deliveryType))
            ? String(body.deliveryType)
            : 'administrative_guidance',
          pricingModel: ALLOWED_PRICING_MODELS.has(String(body.pricingModel))
            ? String(body.pricingModel)
            : 'custom_quote',
          remoteAvailable: body.remoteAvailable !== false,
          requiresLicense: Boolean(body.requiresLicense),
          licenseLabel: cleanText(body.licenseLabel, 140),
          disclaimer: cleanText(body.disclaimer, 1000),
          isFeatured: Boolean(body.isFeatured),
          isAvailable: body.isAvailable !== false,
          seoTitle: `${title} | BusinessHub Global`,
          seoDescription: summary.slice(0, 160),
        })
        .returning();
      res.status(201).json({ service: created });
    } catch (err) {
      handleRouteError(res, 'POST /api/intl/admin/services', err);
    }
  }
);

internationalRouter.patch(
  '/admin/services/:id',
  requireAuth,
  requirePermission('intl_marketplace.manage'),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid ID.' });
        return;
      }
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const patch: Record<string, unknown> = { updatedAt: new Date() };
      if (body.isAvailable !== undefined) patch.isAvailable = Boolean(body.isAvailable);
      if (body.isFeatured !== undefined) patch.isFeatured = Boolean(body.isFeatured);
      if (body.title !== undefined) patch.title = cleanText(body.title, 180);
      if (body.summary !== undefined) patch.summary = cleanText(body.summary, 600);
      if (body.requiresLicense !== undefined) patch.requiresLicense = Boolean(body.requiresLicense);

      const [updated] = await db.update(intlServices).set(patch).where(eq(intlServices.id, id)).returning();
      if (!updated) {
        res.status(404).json({ error: 'Service not found.' });
        return;
      }
      res.json({ service: updated });
    } catch (err) {
      handleRouteError(res, 'PATCH /api/intl/admin/services/:id', err);
    }
  }
);

internationalRouter.get(
  '/admin/research',
  requireAuth,
  requirePermission('intl_marketplace.manage'),
  async (_req: AuthRequest, res: Response) => {
    try {
      const sources = await db
        .select()
        .from(intlResearchSources)
        .orderBy(asc(intlResearchSources.countrySlug), asc(intlResearchSources.sourceName));
      res.json({ sources });
    } catch (err) {
      handleRouteError(res, 'GET /api/intl/admin/research', err);
    }
  }
);

internationalRouter.post(
  '/admin/research',
  requireAuth,
  requirePermission('intl_marketplace.manage'),
  async (req: AuthRequest, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const countrySlug = cleanText(body.countrySlug, 80);
      const sourceName = cleanText(body.sourceName, 160);
      const officialUrl = safeUrl(body.officialUrl);
      if (!countrySlug || !sourceName || !officialUrl) {
        res.status(400).json({ error: 'Country, source name, and valid official URL are required.' });
        return;
      }
      const [created] = await db
        .insert(intlResearchSources)
        .values({
          countrySlug,
          categorySlug: cleanText(body.categorySlug, 80),
          sourceName,
          officialUrl,
          verificationStatus:
            body.verificationStatus === 'needs_review' || body.verificationStatus === 'outdated'
              ? body.verificationStatus
              : 'verified',
          lastCheckedAt: new Date().toISOString().slice(0, 10),
          demandNotes: cleanText(body.demandNotes, 600),
          createdBy: req.profile?.id ?? null,
        })
        .returning();
      res.status(201).json({ source: created });
    } catch (err) {
      handleRouteError(res, 'POST /api/intl/admin/research', err);
    }
  }
);

internationalRouter.get(
  '/admin/requests',
  requireAuth,
  requirePermission('intl_marketplace.manage'),
  async (_req: AuthRequest, res: Response) => {
    try {
      const [requests, disputes] = await Promise.all([
        db.select().from(intlRequests).orderBy(desc(intlRequests.createdAt)).limit(200),
        db.select().from(intlDisputes).orderBy(desc(intlDisputes.createdAt)).limit(100),
      ]);
      res.json({ requests, disputes });
    } catch (err) {
      handleRouteError(res, 'GET /api/intl/admin/requests', err);
    }
  }
);

internationalRouter.patch(
  '/admin/requests/:id',
  requireAuth,
  requirePermission('intl_marketplace.manage'),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid request ID.' });
        return;
      }
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const patch: Record<string, unknown> = { updatedAt: new Date() };
      if (body.status && ALLOWED_REQUEST_STATUSES.has(String(body.status))) {
        patch.status = String(body.status);
      }
      if (body.adminNotes !== undefined) patch.adminNotes = cleanText(body.adminNotes, 2000);
      if (body.quotedAmount !== undefined) {
        const num = Number(body.quotedAmount);
        patch.quotedAmount = Number.isFinite(num) && num >= 0 ? num.toFixed(2) : null;
      }
      if (body.providerId !== undefined) patch.providerId = body.providerId ? parsePositiveInt(body.providerId) : null;

      const [updated] = await db.update(intlRequests).set(patch).where(eq(intlRequests.id, id)).returning();
      if (!updated) {
        res.status(404).json({ error: 'Request not found.' });
        return;
      }
      await recordAuditLog({
        actor: req.profile,
        action: 'intl_marketplace.request.update',
        entityType: 'intl_requests',
        entityId: id,
        details: { status: updated.status, quotedAmount: updated.quotedAmount },
        ipAddress: req.ip,
      });
      res.json({ request: updated });
    } catch (err) {
      handleRouteError(res, 'PATCH /api/intl/admin/requests/:id', err);
    }
  }
);

internationalRouter.patch(
  '/admin/disputes/:id',
  requireAuth,
  requirePermission('intl_marketplace.manage'),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid dispute ID.' });
        return;
      }
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const status =
        body.status === 'investigating' || body.status === 'resolved' || body.status === 'closed'
          ? body.status
          : 'open';
      const [updated] = await db
        .update(intlDisputes)
        .set({
          status,
          resolutionNote: cleanText(body.resolutionNote, 1500),
          resolvedBy: status === 'resolved' || status === 'closed' ? req.profile?.id ?? null : null,
          updatedAt: new Date(),
        })
        .where(eq(intlDisputes.id, id))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'Dispute not found.' });
        return;
      }
      res.json({ dispute: updated });
    } catch (err) {
      handleRouteError(res, 'PATCH /api/intl/admin/disputes/:id', err);
    }
  }
);
