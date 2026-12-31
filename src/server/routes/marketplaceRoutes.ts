import { and, asc, count, desc, eq, ilike, ne, or } from 'drizzle-orm';
import { Router, type Request, type Response } from 'express';
import {
  KENYA_COUNTIES,
  KENYA_MARKETPLACE_CATEGORIES,
  KENYA_MARKETPLACE_SERVICES,
} from '../../data/kenyaMarketplaceSeed.ts';
import { db, isDatabaseConfigured } from '../../db/index.ts';
import {
  crmLeads,
  marketplaceCategories,
  marketplaceCounties,
  marketplaceProviders,
  marketplaceRequests,
  marketplaceReviews,
  marketplaceServices,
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
import { hasPermission, requirePermission } from '../rbac.ts';

export const marketplaceRouter = Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[+\d\s().-]{7,24}$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const ALLOWED_PRICING_MODELS = new Set([
  'fixed_price',
  'custom_quote',
  'hourly_consultation',
  'project_based',
  'monthly_retainer',
  'subscription',
  'professional_booking',
  'referral_service',
  'guided_assistance',
  'done_for_you',
]);

const ALLOWED_DELIVERY_TYPES = new Set([
  'administrative_guidance',
  'done_for_you',
  'licensed_professional_required',
  'referral_only',
]);

const ALLOWED_PROVIDER_TYPES = new Set([
  'employee',
  'contractor',
  'independent_pro',
  'referral_partner',
]);

const ALLOWED_VERIFY_STATUSES = new Set(['pending_verification', 'verified', 'suspended']);

const ALLOWED_REQUEST_STATUSES = new Set([
  'new',
  'under_review',
  'quoted',
  'assigned',
  'in_progress',
  'completed',
  'cancelled',
]);

const ALLOWED_SECTOR_GROUPS = new Set([
  'government',
  'tax_finance',
  'business',
  'education_career',
  'property_transport',
  'tech_creative',
  'specialized',
]);

// Simple in-memory rate limiters for public write / AI endpoints
const reqRateMap = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = reqRateMap.get(key);
  if (!entry || now > entry.resetAt) {
    reqRateMap.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }
  entry.count += 1;
  return entry.count > max;
}

// Guard against users accidentally submitting credential patterns in public requests
const SENSITIVE_CRED_RE = /\b(password|passwd|pin\s*number|mpesa\s*pin|otp\s*code|cvv|secret\s*key)\s*[:=]\s*\S+/i;

function sanitizeSlug(raw: unknown, fallback?: string): string {
  const base = cleanText(raw, 120)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (base && SLUG_RE.test(base)) return base;
  return fallback || '';
}

function sanitizeOfficialLinks(raw: unknown): Array<{ label: string; url: string }> {
  if (!Array.isArray(raw)) return [];
  const out: Array<{ label: string; url: string }> = [];
  for (const item of raw.slice(0, 12)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const label = cleanText(obj.label, 120);
    const url = safeUrl(obj.url);
    if (label && url) out.push({ label, url });
  }
  return out;
}

function sanitizeFaqs(raw: unknown): Array<{ q: string; a: string }> {
  if (!Array.isArray(raw)) return [];
  const out: Array<{ q: string; a: string }> = [];
  for (const item of raw.slice(0, 15)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const q = cleanText(obj.q, 300);
    const a = cleanText(obj.a, 1200);
    if (q && a) out.push({ q, a });
  }
  return out;
}

function sanitizeStringArray(raw: unknown, maxItems = 25, maxLen = 240): string[] {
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
 * Idempotently seeds the verified Kenya Master Services Marketplace catalog
 * (23 categories, 47 counties, 57 services). Zero fake providers or reviews are ever seeded.
 */
export async function seedKenyaMarketplace(options?: { forceUpdate?: boolean }) {
  const forceUpdate = options?.forceUpdate === true;
  let categoriesProcessed = 0;
  let countiesProcessed = 0;
  let servicesProcessed = 0;

  for (const cat of KENYA_MARKETPLACE_CATEGORIES) {
    if (forceUpdate) {
      await db
        .insert(marketplaceCategories)
        .values({
          slug: cat.slug,
          name: cat.name,
          shortName: cat.shortName,
          sectorGroup: cat.sectorGroup,
          description: cat.description,
          iconKey: cat.iconKey,
          requiresComplianceNote: cat.requiresComplianceNote,
          sortOrder: cat.sortOrder,
          isActive: true,
        })
        .onConflictDoUpdate({
          target: marketplaceCategories.slug,
          set: {
            name: cat.name,
            shortName: cat.shortName,
            sectorGroup: cat.sectorGroup,
            description: cat.description,
            iconKey: cat.iconKey,
            requiresComplianceNote: cat.requiresComplianceNote,
            sortOrder: cat.sortOrder,
            updatedAt: new Date(),
          },
        });
    } else {
      await db
        .insert(marketplaceCategories)
        .values({
          slug: cat.slug,
          name: cat.name,
          shortName: cat.shortName,
          sectorGroup: cat.sectorGroup,
          description: cat.description,
          iconKey: cat.iconKey,
          requiresComplianceNote: cat.requiresComplianceNote,
          sortOrder: cat.sortOrder,
          isActive: true,
        })
        .onConflictDoNothing({ target: marketplaceCategories.slug });
    }
    categoriesProcessed += 1;
  }

  for (const county of KENYA_COUNTIES) {
    if (forceUpdate) {
      await db
        .insert(marketplaceCounties)
        .values({
          code: county.code,
          slug: county.slug,
          name: county.name,
          region: county.region,
          officialPortalUrl: county.officialPortalUrl,
          servicesOffered: county.servicesOffered,
          onlineReadinessNote: county.onlineReadinessNote,
          researchVerifiedAt: '2026-12-31',
          isActive: true,
        })
        .onConflictDoUpdate({
          target: marketplaceCounties.slug,
          set: {
            code: county.code,
            name: county.name,
            region: county.region,
            officialPortalUrl: county.officialPortalUrl,
            servicesOffered: county.servicesOffered,
            onlineReadinessNote: county.onlineReadinessNote,
            updatedAt: new Date(),
          },
        });
    } else {
      await db
        .insert(marketplaceCounties)
        .values({
          code: county.code,
          slug: county.slug,
          name: county.name,
          region: county.region,
          officialPortalUrl: county.officialPortalUrl,
          servicesOffered: county.servicesOffered,
          onlineReadinessNote: county.onlineReadinessNote,
          researchVerifiedAt: '2026-12-31',
          isActive: true,
        })
        .onConflictDoNothing({ target: marketplaceCounties.slug });
    }
    countiesProcessed += 1;
  }

  for (const svc of KENYA_MARKETPLACE_SERVICES) {
    const payload = {
      slug: svc.slug,
      title: svc.title,
      categorySlug: svc.categorySlug,
      subcategory: svc.subcategory,
      summary: svc.summary,
      problemSolved: svc.problemSolved,
      howWeAssist: svc.howWeAssist,
      requirements: svc.requirements,
      processSteps: svc.processSteps,
      deliverables: svc.deliverables,
      officialLinks: svc.officialLinks,
      faqs: svc.faqs,
      relatedSlugs: svc.relatedSlugs,
      seoTitle: svc.seoTitle,
      seoDescription: svc.seoDescription,
      keywords: svc.keywords,
      pricingModel: svc.pricingModel,
      govFeeNote:
        svc.govFeeNote ||
        'Official government or third-party statutory charges (if applicable) are paid directly by the client through the official portal and are strictly separate from BusinessHub Global assistance fees.',
      currency: svc.currency,
      deliveryType: svc.deliveryType,
      requiresLicense: Boolean(svc.requiresLicense),
      licenseLabel: svc.licenseLabel || '',
      disclaimer: svc.disclaimer,
      countyScope: svc.countyScope || 'national',
      availableCounties: [],
      isFeatured: Boolean(svc.isFeatured),
      isAvailable: true,
      researchVerifiedAt: '2026-12-31',
      sortOrder: svc.sortOrder,
    };

    if (forceUpdate) {
      await db
        .insert(marketplaceServices)
        .values(payload)
        .onConflictDoUpdate({
          target: marketplaceServices.slug,
          set: {
            title: payload.title,
            categorySlug: payload.categorySlug,
            subcategory: payload.subcategory,
            summary: payload.summary,
            problemSolved: payload.problemSolved,
            howWeAssist: payload.howWeAssist,
            requirements: payload.requirements,
            processSteps: payload.processSteps,
            deliverables: payload.deliverables,
            officialLinks: payload.officialLinks,
            faqs: payload.faqs,
            relatedSlugs: payload.relatedSlugs,
            seoTitle: payload.seoTitle,
            seoDescription: payload.seoDescription,
            keywords: payload.keywords,
            pricingModel: payload.pricingModel,
            govFeeNote: payload.govFeeNote,
            currency: payload.currency,
            deliveryType: payload.deliveryType,
            requiresLicense: payload.requiresLicense,
            licenseLabel: payload.licenseLabel,
            disclaimer: payload.disclaimer,
            countyScope: payload.countyScope,
            isFeatured: payload.isFeatured,
            sortOrder: payload.sortOrder,
            updatedAt: new Date(),
          },
        });
    } else {
      await db
        .insert(marketplaceServices)
        .values(payload)
        .onConflictDoNothing({ target: marketplaceServices.slug });
    }
    servicesProcessed += 1;
  }

  return { categoriesProcessed, countiesProcessed, servicesProcessed };
}

export async function seedKenyaMarketplaceIfEmpty() {
  if (!isDatabaseConfigured) {
    return;
  }
  try {
    const [svcCount] = await db.select({ value: count() }).from(marketplaceServices);
    const [catCount] = await db.select({ value: count() }).from(marketplaceCategories);
    const [cntCount] = await db.select({ value: count() }).from(marketplaceCounties);
    if (
      (catCount?.value ?? 0) < KENYA_MARKETPLACE_CATEGORIES.length ||
      (cntCount?.value ?? 0) < KENYA_COUNTIES.length ||
      (svcCount?.value ?? 0) === 0
    ) {
      const result = await seedKenyaMarketplace({ forceUpdate: false });
      console.log(
        `Kenya Marketplace catalog synced: ${result.categoriesProcessed} categories, ${result.countiesProcessed} counties, ${result.servicesProcessed} services.`
      );
    }
  } catch (err) {
    console.error('Kenya Marketplace startup seed check failed:', err);
  }
}

// =============================================================================
// PUBLIC MARKETPLACE ROUTES (No Auth Required)
// =============================================================================

marketplaceRouter.get('/overview', async (_req: Request, res: Response) => {
  try {
    const [[catRow], [svcRow], [countyRow], [providerRow], featured] = await Promise.all([
      db.select({ value: count() }).from(marketplaceCategories).where(eq(marketplaceCategories.isActive, true)),
      db.select({ value: count() }).from(marketplaceServices).where(eq(marketplaceServices.isAvailable, true)),
      db.select({ value: count() }).from(marketplaceCounties).where(eq(marketplaceCounties.isActive, true)),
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
        .from(marketplaceServices)
        .where(and(eq(marketplaceServices.isAvailable, true), eq(marketplaceServices.isFeatured, true)))
        .orderBy(asc(marketplaceServices.sortOrder), asc(marketplaceServices.title))
        .limit(12),
    ]);

    res.json({
      stats: {
        categories: Number(catRow?.value ?? 0),
        services: Number(svcRow?.value ?? 0),
        counties: Number(countyRow?.value ?? 0),
        verifiedProviders: Number(providerRow?.value ?? 0),
      },
      aiAssistantConfigured: isGeminiConfigured(),
      featuredServices: featured,
    });
  } catch (err) {
    handleRouteError(res, 'GET /api/marketplace/overview', err);
  }
});

marketplaceRouter.get('/categories', async (req: Request, res: Response) => {
  try {
    const sector = cleanText(req.query.sector, 40);
    const categories = await db
      .select()
      .from(marketplaceCategories)
      .where(
        sector && ALLOWED_SECTOR_GROUPS.has(sector)
          ? and(eq(marketplaceCategories.isActive, true), eq(marketplaceCategories.sectorGroup, sector))
          : eq(marketplaceCategories.isActive, true)
      )
      .orderBy(asc(marketplaceCategories.sortOrder), asc(marketplaceCategories.name));

    const svcCounts = await db
      .select({
        categorySlug: marketplaceServices.categorySlug,
        total: count(),
      })
      .from(marketplaceServices)
      .where(eq(marketplaceServices.isAvailable, true))
      .groupBy(marketplaceServices.categorySlug);

    const countMap = new Map<string, number>();
    for (const row of svcCounts) countMap.set(row.categorySlug, Number(row.total));

    res.json({
      categories: categories.map((c) => ({
        ...c,
        serviceCount: countMap.get(c.slug) ?? 0,
      })),
    });
  } catch (err) {
    handleRouteError(res, 'GET /api/marketplace/categories', err);
  }
});

marketplaceRouter.get('/services', async (req: Request, res: Response) => {
  try {
    const q = cleanText(req.query.q, 120);
    const category = cleanText(req.query.category, 80);
    const county = cleanText(req.query.county, 80);
    const deliveryType = cleanText(req.query.deliveryType, 60);
    const pricingModel = cleanText(req.query.pricingModel, 60);
    const featured = req.query.featured === 'true';

    const conditions = [eq(marketplaceServices.isAvailable, true)];
    if (category) conditions.push(eq(marketplaceServices.categorySlug, category));
    if (deliveryType && ALLOWED_DELIVERY_TYPES.has(deliveryType)) {
      conditions.push(eq(marketplaceServices.deliveryType, deliveryType));
    }
    if (pricingModel && ALLOWED_PRICING_MODELS.has(pricingModel)) {
      conditions.push(eq(marketplaceServices.pricingModel, pricingModel));
    }
    if (featured) conditions.push(eq(marketplaceServices.isFeatured, true));

    if (q) {
      const pattern = `%${q}%`;
      const searchCond = or(
        ilike(marketplaceServices.title, pattern),
        ilike(marketplaceServices.summary, pattern),
        ilike(marketplaceServices.subcategory, pattern),
        ilike(marketplaceServices.problemSolved, pattern)
      );
      if (searchCond) conditions.push(searchCond);
    }

    let rows = await db
      .select()
      .from(marketplaceServices)
      .where(and(...conditions))
      .orderBy(desc(marketplaceServices.isFeatured), asc(marketplaceServices.sortOrder), asc(marketplaceServices.title));

    if (county) {
      rows = rows.filter(
        (s) =>
          s.countyScope === 'national' ||
          (Array.isArray(s.availableCounties) && s.availableCounties.includes(county))
      );
    }

    res.json({ services: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/marketplace/services', err);
  }
});

marketplaceRouter.get('/services/:slug', async (req: Request, res: Response) => {
  try {
    const slug = cleanText(req.params.slug, 140);
    const [service] = await db
      .select()
      .from(marketplaceServices)
      .where(and(eq(marketplaceServices.slug, slug), eq(marketplaceServices.isAvailable, true)));

    if (!service) {
      res.status(404).json({ error: 'Service not found.' });
      return;
    }

    const [[category], allRelatedCandidates, reviews, providers] = await Promise.all([
      db.select().from(marketplaceCategories).where(eq(marketplaceCategories.slug, service.categorySlug)),
      db
        .select({
          id: marketplaceServices.id,
          slug: marketplaceServices.slug,
          title: marketplaceServices.title,
          categorySlug: marketplaceServices.categorySlug,
          subcategory: marketplaceServices.subcategory,
          summary: marketplaceServices.summary,
          deliveryType: marketplaceServices.deliveryType,
          pricingModel: marketplaceServices.pricingModel,
        })
        .from(marketplaceServices)
        .where(and(eq(marketplaceServices.isAvailable, true), ne(marketplaceServices.slug, service.slug)))
        .orderBy(asc(marketplaceServices.sortOrder)),
      db
        .select({
          id: marketplaceReviews.id,
          authorName: marketplaceReviews.authorName,
          rating: marketplaceReviews.rating,
          comment: marketplaceReviews.comment,
          isVerifiedPurchase: marketplaceReviews.isVerifiedPurchase,
          createdAt: marketplaceReviews.createdAt,
        })
        .from(marketplaceReviews)
        .where(and(eq(marketplaceReviews.serviceId, service.id), eq(marketplaceReviews.isPublished, true)))
        .orderBy(desc(marketplaceReviews.createdAt))
        .limit(30),
      db
        .select({
          id: marketplaceProviders.id,
          providerRef: marketplaceProviders.providerRef,
          fullName: marketplaceProviders.fullName,
          businessName: marketplaceProviders.businessName,
          providerType: marketplaceProviders.providerType,
          categorySlug: marketplaceProviders.categorySlug,
          specialty: marketplaceProviders.specialty,
          bio: marketplaceProviders.bio,
          qualifications: marketplaceProviders.qualifications,
          countiesServed: marketplaceProviders.countiesServed,
          languages: marketplaceProviders.languages,
          pricingNote: marketplaceProviders.pricingNote,
          consultationAvailable: marketplaceProviders.consultationAvailable,
          availabilityStatus: marketplaceProviders.availabilityStatus,
          verificationStatus: marketplaceProviders.verificationStatus,
        })
        .from(marketplaceProviders)
        .where(
          and(
            eq(marketplaceProviders.categorySlug, service.categorySlug),
            eq(marketplaceProviders.isPublic, true),
            ne(marketplaceProviders.verificationStatus, 'suspended')
          )
        )
        .orderBy(desc(marketplaceProviders.verificationStatus), asc(marketplaceProviders.fullName)),
    ]);

    const relatedSet = new Set(Array.isArray(service.relatedSlugs) ? service.relatedSlugs : []);
    const directRelated = allRelatedCandidates.filter((s) => relatedSet.has(s.slug));
    const sameCatFallback = allRelatedCandidates.filter(
      (s) => !relatedSet.has(s.slug) && s.categorySlug === service.categorySlug
    );
    const relatedServices = [...directRelated, ...sameCatFallback].slice(0, 6);

    res.json({
      service,
      category: category ?? null,
      relatedServices,
      reviews,
      providers,
    });
  } catch (err) {
    handleRouteError(res, 'GET /api/marketplace/services/:slug', err);
  }
});

marketplaceRouter.get('/counties', async (req: Request, res: Response) => {
  try {
    const region = cleanText(req.query.region, 60);
    const q = cleanText(req.query.q, 80);
    const conditions = [eq(marketplaceCounties.isActive, true)];
    if (region && region !== 'all') conditions.push(eq(marketplaceCounties.region, region));
    if (q) {
      const pattern = `%${q}%`;
      const cond = or(
        ilike(marketplaceCounties.name, pattern),
        ilike(marketplaceCounties.code, pattern),
        ilike(marketplaceCounties.region, pattern)
      );
      if (cond) conditions.push(cond);
    }

    const counties = await db
      .select()
      .from(marketplaceCounties)
      .where(and(...conditions))
      .orderBy(asc(marketplaceCounties.code));

    res.json({ counties });
  } catch (err) {
    handleRouteError(res, 'GET /api/marketplace/counties', err);
  }
});

marketplaceRouter.get('/counties/:slug', async (req: Request, res: Response) => {
  try {
    const slug = cleanText(req.params.slug, 100);
    const [county] = await db
      .select()
      .from(marketplaceCounties)
      .where(and(eq(marketplaceCounties.slug, slug), eq(marketplaceCounties.isActive, true)));

    if (!county) {
      res.status(404).json({ error: 'County not found.' });
      return;
    }

    const [services, providers] = await Promise.all([
      db
        .select()
        .from(marketplaceServices)
        .where(eq(marketplaceServices.isAvailable, true))
        .orderBy(desc(marketplaceServices.isFeatured), asc(marketplaceServices.sortOrder)),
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
          availabilityStatus: marketplaceProviders.availabilityStatus,
          verificationStatus: marketplaceProviders.verificationStatus,
        })
        .from(marketplaceProviders)
        .where(
          and(
            eq(marketplaceProviders.isPublic, true),
            ne(marketplaceProviders.verificationStatus, 'suspended')
          )
        ),
    ]);

    const countyServices = services.filter(
      (s) =>
        s.categorySlug === 'county-government-services' ||
        s.countyScope === 'county_specific' ||
        (Array.isArray(s.availableCounties) && s.availableCounties.includes(county.slug))
    );
    const nationalFeatured = services
      .filter((s) => s.countyScope === 'national' && s.isFeatured)
      .slice(0, 12);

    const matchingProviders = providers.filter(
      (p) =>
        Array.isArray(p.countiesServed) &&
        (p.countiesServed.includes(county.slug) ||
          p.countiesServed.includes('all') ||
          p.countiesServed.includes(county.name.toLowerCase()))
    );

    res.json({
      county,
      countyServices,
      nationalServices: nationalFeatured,
      providers: matchingProviders,
    });
  } catch (err) {
    handleRouteError(res, 'GET /api/marketplace/counties/:slug', err);
  }
});

marketplaceRouter.get('/providers', async (req: Request, res: Response) => {
  try {
    const category = cleanText(req.query.category, 80);
    const county = cleanText(req.query.county, 80);
    const providerType = cleanText(req.query.providerType, 40);

    const conditions = [
      eq(marketplaceProviders.isPublic, true),
      ne(marketplaceProviders.verificationStatus, 'suspended'),
    ];
    if (category) conditions.push(eq(marketplaceProviders.categorySlug, category));
    if (providerType && ALLOWED_PROVIDER_TYPES.has(providerType)) {
      conditions.push(eq(marketplaceProviders.providerType, providerType));
    }

    let rows = await db
      .select({
        id: marketplaceProviders.id,
        providerRef: marketplaceProviders.providerRef,
        fullName: marketplaceProviders.fullName,
        businessName: marketplaceProviders.businessName,
        providerType: marketplaceProviders.providerType,
        categorySlug: marketplaceProviders.categorySlug,
        specialty: marketplaceProviders.specialty,
        bio: marketplaceProviders.bio,
        qualifications: marketplaceProviders.qualifications,
        portfolioUrl: marketplaceProviders.portfolioUrl,
        countiesServed: marketplaceProviders.countiesServed,
        languages: marketplaceProviders.languages,
        pricingNote: marketplaceProviders.pricingNote,
        consultationAvailable: marketplaceProviders.consultationAvailable,
        availabilityStatus: marketplaceProviders.availabilityStatus,
        verificationStatus: marketplaceProviders.verificationStatus,
      })
      .from(marketplaceProviders)
      .where(and(...conditions))
      .orderBy(desc(marketplaceProviders.verificationStatus), asc(marketplaceProviders.fullName));

    if (county) {
      rows = rows.filter(
        (p) =>
          Array.isArray(p.countiesServed) &&
          (p.countiesServed.includes(county) || p.countiesServed.includes('all'))
      );
    }

    res.json({ providers: rows });
  } catch (err) {
    handleRouteError(res, 'GET /api/marketplace/providers', err);
  }
});

// Universal Customer Service Request Intake (links directly into Phase 2/3 CRM & Service Requests)
marketplaceRouter.post('/requests', async (req: Request, res: Response) => {
  const clientIp = req.ip || 'unknown';
  if (checkRateLimit(`req:${clientIp}`, 20, 10 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many requests submitted. Please wait a few minutes and try again.' });
    return;
  }

  try {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const serviceSlug = cleanText(body.serviceSlug, 140);
    const serviceTitleInput = cleanText(body.serviceTitle, 180);
    const countySlug = cleanText(body.countySlug, 80);
    const providerIdRaw = parsePositiveInt(body.providerId);
    const customerName = cleanText(body.customerName, 120);
    const customerEmail = cleanText(body.customerEmail, 160).toLowerCase();
    const customerPhone = cleanText(body.customerPhone, 40);
    const description = cleanText(body.description, 3000);
    const preferredModel = cleanText(body.preferredModel, 60) || 'guided_assistance';

    const fieldErrors: Record<string, string> = {};
    if (customerName.length < 2) fieldErrors.customerName = 'Please enter your full name.';
    if (!EMAIL_RE.test(customerEmail)) fieldErrors.customerEmail = 'Please enter a valid email address.';
    if (customerPhone && !PHONE_RE.test(customerPhone)) {
      fieldErrors.customerPhone = 'Please enter a valid phone number.';
    }
    if (description.length < 15) {
      fieldErrors.description = 'Please describe what you need help with (at least 15 characters).';
    }
    if (SENSITIVE_CRED_RE.test(description)) {
      fieldErrors.description =
        'For your security, remove any passwords, PINs, OTP codes, or secret keys before submitting.';
    }

    if (Object.keys(fieldErrors).length > 0) {
      res.status(400).json({ error: 'Please review the highlighted fields.', fieldErrors });
      return;
    }

    const optionalProfile = await tryResolveOptionalProfile(req);

    let matchedService: typeof marketplaceServices.$inferSelect | null = null;
    if (serviceSlug) {
      const [row] = await db
        .select()
        .from(marketplaceServices)
        .where(eq(marketplaceServices.slug, serviceSlug));
      matchedService = row ?? null;
    }

    let validProviderId: number | null = null;
    if (providerIdRaw) {
      const [prov] = await db
        .select({ id: marketplaceProviders.id, isPublic: marketplaceProviders.isPublic })
        .from(marketplaceProviders)
        .where(eq(marketplaceProviders.id, providerIdRaw));
      if (prov?.isPublic) validProviderId = prov.id;
    }

    const serviceTitle = matchedService?.title || serviceTitleInput || 'Kenya Marketplace Assistance';
    const requestRef = makeRef('MKT');
    const leadRef = makeRef('LEAD');

    // Auto-create Phase 3 CRM Lead so operations teams see it immediately in CRM & Renewals
    const [leadRow] = await db
      .insert(crmLeads)
      .values({
        leadRef,
        contactName: customerName,
        companyName: optionalProfile?.companyName || '',
        email: customerEmail,
        phone: customerPhone,
        source: 'kenya_marketplace',
        serviceInterest: serviceTitle,
        currency: matchedService?.currency || 'KES',
        segment: 'individual',
        status: 'new_lead',
        notes: `Marketplace Request ${requestRef}${countySlug ? ` | County: ${countySlug}` : ''}\nModel: ${preferredModel}\n${description.slice(0, 600)}`,
        convertedClientId: optionalProfile?.id ?? null,
      })
      .returning();

    // If caller is authenticated as a client, also link a Phase 2 service_requests row
    let linkedSrId: number | null = null;
    if (optionalProfile) {
      const srRef = makeRef('SR');
      const [srRow] = await db
        .insert(serviceRequests)
        .values({
          referenceCode: srRef,
          clientId: optionalProfile.id,
          divisionName: 'Kenya Marketplace',
          serviceName: serviceTitle,
          businessName: optionalProfile.companyName || '',
          description: `${description}${countySlug ? `\nCounty: ${countySlug}` : ''}`,
          status: 'submitted',
          adminNotes: `Linked from Kenya Marketplace Request ${requestRef}.`,
        })
        .returning();
      linkedSrId = srRow?.id ?? null;
    }

    const [created] = await db
      .insert(marketplaceRequests)
      .values({
        requestRef,
        serviceId: matchedService?.id ?? null,
        serviceSlug: matchedService?.slug ?? serviceSlug,
        serviceTitle,
        countySlug,
        providerId: validProviderId,
        clientId: optionalProfile?.id ?? null,
        customerName,
        customerEmail,
        customerPhone,
        description,
        preferredModel: ALLOWED_PRICING_MODELS.has(preferredModel) ? preferredModel : 'guided_assistance',
        status: 'new',
        linkedServiceRequestId: linkedSrId,
        linkedCrmLeadId: leadRow?.id ?? null,
      })
      .returning();

    await notifyAdmins({
      type: 'marketplace_request',
      title: `New Kenya Service Request: ${requestRef}`,
      body: `${customerName} requested "${serviceTitle}"${countySlug ? ` (${countySlug})` : ''}.`,
      linkPath: '/admin/kenya-marketplace',
    });

    res.status(201).json({
      ok: true,
      request: {
        id: created.id,
        requestRef: created.requestRef,
        serviceTitle: created.serviceTitle,
        status: created.status,
        linkedToPortal: Boolean(linkedSrId),
        createdAt: created.createdAt,
      },
      message:
        'Your request has been saved and routed to the BusinessHub Global Kenya desk. Never share portal passwords, PINs, or OTPs.',
    });
  } catch (err) {
    handleRouteError(res, 'POST /api/marketplace/requests', err);
  }
});

// AI Service Discovery Assistant (uses real DB catalog + Gemini when configured; honest fallback otherwise)
marketplaceRouter.post('/ai-discover', async (req: Request, res: Response) => {
  const clientIp = req.ip || 'unknown';
  if (checkRateLimit(`ai-disc:${clientIp}`, 20, 10 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many discovery queries right now. Please wait a minute and try again.' });
    return;
  }

  try {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const query = cleanText(body.query, 600);
    if (query.length < 3) {
      res.status(400).json({ error: 'Please describe the service or task you need help with.' });
      return;
    }

    if (SENSITIVE_CRED_RE.test(query)) {
      res.status(400).json({
        error: 'For your safety, never enter passwords, PINs, or OTP codes into the assistant.',
      });
      return;
    }

    const allServices = await db
      .select({
        slug: marketplaceServices.slug,
        title: marketplaceServices.title,
        categorySlug: marketplaceServices.categorySlug,
        subcategory: marketplaceServices.subcategory,
        summary: marketplaceServices.summary,
        keywords: marketplaceServices.keywords,
        deliveryType: marketplaceServices.deliveryType,
        pricingModel: marketplaceServices.pricingModel,
        requirements: marketplaceServices.requirements,
        officialLinks: marketplaceServices.officialLinks,
        requiresLicense: marketplaceServices.requiresLicense,
        disclaimer: marketplaceServices.disclaimer,
      })
      .from(marketplaceServices)
      .where(eq(marketplaceServices.isAvailable, true));

    // Score real database catalog records by token overlap
    const stopWords = new Set(['the', 'and', 'for', 'with', 'how', 'can', 'you', 'help', 'need', 'want', 'my', 'in', 'to', 'of', 'a', 'an', 'on', 'is', 'kenya', 'apply', 'get', 'online']);
    const tokens = query
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2 && !stopWords.has(t));

    const scored = allServices
      .map((s) => {
        const kwText = Array.isArray(s.keywords) ? s.keywords.join(' ').toLowerCase() : '';
        const haystack = `${s.title} ${s.subcategory} ${s.summary} ${s.categorySlug} ${kwText}`.toLowerCase();
        let score = 0;
        for (const t of tokens) {
          if (s.title.toLowerCase().includes(t)) score += 6;
          else if (kwText.includes(t)) score += 4;
          else if (haystack.includes(t)) score += 2;
        }
        return { service: s, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);

    const candidateList = scored.length > 0 ? scored.map((x) => x.service) : allServices.slice(0, 6);

    const catalogPayload = candidateList.map((s) => ({
      slug: s.slug,
      title: s.title,
      category: s.categorySlug,
      deliveryType: s.deliveryType,
      requiresLicense: s.requiresLicense,
      summary: s.summary,
      requirements: s.requirements.slice(0, 5),
      officialLinks: s.officialLinks.slice(0, 2),
    }));

    const buildFallbackResponse = (note: string) => ({
      aiMode: 'catalog_match_only' as const,
      configured: isGeminiConfigured(),
      note,
      summary:
        scored.length > 0
          ? `Found ${scored.length} matching Kenyan service${scored.length === 1 ? '' : 's'} in the BusinessHub Global catalog for "${query}".`
          : `No exact keyword match was found for "${query}". Browse our 23 categories below or submit a custom service request.`,
      recommendedServices: scored.slice(0, 5).map((x) => ({
        slug: x.service.slug,
        title: x.service.title,
        categorySlug: x.service.categorySlug,
        summary: x.service.summary,
        deliveryType: x.service.deliveryType,
        requiresLicense: x.service.requiresLicense,
        officialLinks: x.service.officialLinks.slice(0, 2),
      })),
      checklist:
        scored[0]?.service.requirements?.slice(0, 5) ?? [
          'National ID, Passport, or business registration details (kept private by you)',
          'Active email address and Kenyan phone number',
        ],
      followUpQuestions: [
        'Is this request for an individual, SME, NGO, or corporate entity?',
        'Which Kenyan county applies (if it involves a county permit or property)?',
      ],
      routingSuggestion: scored[0]?.service.requiresLicense
        ? 'This area may require a licensed professional (e.g., CPA, Advocate, Architect, or EIA Expert).'
        : 'You can start with guided administrative assistance or submit a custom quote request.',
      safetyNotice:
        'Never share eCitizen, iTax, M-Pesa, bank, or social media passwords or OTP codes with anyone.',
    });

    if (!isGeminiConfigured()) {
      res.json(
        buildFallbackResponse(
          'Live AI guidance is unavailable because GEMINI_API_KEY is not configured on the server. Showing real database catalog matches only.'
        )
      );
      return;
    }

    try {
      const systemInstruction = [
        'You are the BusinessHub Global Kenya Service Discovery Assistant.',
        'STRICT GROUNDING RULES:',
        '- Recommend ONLY services whose exact "slug" appears inside <catalog_matches>.',
        '- NEVER invent URLs, government fees, approval timelines, legal advice, or unverified requirements.',
        '- Remind users never to share eCitizen, iTax, M-Pesa, or bank passwords/OTPs.',
        '- If a service requires a licensed professional, state that clearly.',
        '- Respond ONLY with a valid JSON object matching:',
        '{ "summary": string, "recommendedSlugs": string[], "checklist": string[], "followUpQuestions": string[], "routingSuggestion": string }',
      ].join('\n');

      const userPrompt = [
        sanitizeUntrustedContext('user_query', query, 700),
        sanitizeUntrustedContext('catalog_matches', JSON.stringify(catalogPayload), 7000),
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
        routingSuggestion?: string;
      }>(aiRes.text);

      const allowedBySlug = new Map(candidateList.map((s) => [s.slug, s]));
      const chosenSlugs = Array.isArray(parsed?.recommendedSlugs)
        ? parsed.recommendedSlugs
            .map((v) => String(v))
            .filter((slug) => allowedBySlug.has(slug))
            .slice(0, 5)
        : [];

      const finalMatches =
        chosenSlugs.length > 0
          ? chosenSlugs.map((slug) => allowedBySlug.get(slug)!).filter(Boolean)
          : scored.slice(0, 5).map((x) => x.service);

      res.json({
        aiMode: 'gemini_live' as const,
        modelUsed: aiRes.model,
        configured: true,
        summary: cleanText(parsed?.summary, 800) || `Matched ${finalMatches.length} relevant services for your request.`,
        recommendedServices: finalMatches.map((s) => ({
          slug: s.slug,
          title: s.title,
          categorySlug: s.categorySlug,
          summary: s.summary,
          deliveryType: s.deliveryType,
          requiresLicense: s.requiresLicense,
          officialLinks: s.officialLinks.slice(0, 2),
        })),
        checklist: sanitizeStringArray(parsed?.checklist, 8, 220),
        followUpQuestions: sanitizeStringArray(parsed?.followUpQuestions, 4, 220),
        routingSuggestion:
          cleanText(parsed?.routingSuggestion, 400) ||
          'Submit a service request on any recommended page for guided assistance.',
        safetyNotice:
          'Never share eCitizen, iTax, M-Pesa, bank, or social media passwords or OTP codes with anyone.',
      });
    } catch {
      res.json(
        buildFallbackResponse(
          'Live AI temporarily unavailable. Showing verified database catalog matches only.'
        )
      );
    }
  } catch (err) {
    handleRouteError(res, 'POST /api/marketplace/ai-discover', err);
  }
});

// =============================================================================
// AUTHENTICATED CLIENT REVIEW ROUTE
// =============================================================================

marketplaceRouter.post('/reviews', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const profile = req.profile!;
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const serviceId = parsePositiveInt(body.serviceId);
    const ratingRaw = Number(body.rating);
    const comment = cleanText(body.comment, 1000);

    if (!serviceId) {
      res.status(400).json({ error: 'Valid serviceId is required.' });
      return;
    }
    if (!Number.isInteger(ratingRaw) || ratingRaw < 1 || ratingRaw > 5) {
      res.status(400).json({ error: 'Rating must be an integer between 1 and 5.' });
      return;
    }
    if (comment.length < 10) {
      res.status(400).json({ error: 'Please write at least 10 characters in your review.' });
      return;
    }

    const [svc] = await db
      .select({ id: marketplaceServices.id })
      .from(marketplaceServices)
      .where(eq(marketplaceServices.id, serviceId));
    if (!svc) {
      res.status(404).json({ error: 'Service not found.' });
      return;
    }

    // Check if the caller has a completed marketplace request for this service
    const [completedReq] = await db
      .select({ id: marketplaceRequests.id, providerId: marketplaceRequests.providerId })
      .from(marketplaceRequests)
      .where(
        and(
          eq(marketplaceRequests.serviceId, serviceId),
          eq(marketplaceRequests.clientId, profile.id),
          eq(marketplaceRequests.status, 'completed')
        )
      )
      .limit(1);

    const [review] = await db
      .insert(marketplaceReviews)
      .values({
        serviceId,
        providerId: completedReq?.providerId ?? null,
        requestId: completedReq?.id ?? null,
        clientId: profile.id,
        authorName: profile.fullName || profile.email.split('@')[0] || 'Client',
        rating: ratingRaw,
        comment,
        isVerifiedPurchase: Boolean(completedReq),
        isPublished: true,
      })
      .returning();

    res.status(201).json({ review });
  } catch (err) {
    handleRouteError(res, 'POST /api/marketplace/reviews', err);
  }
});

// =============================================================================
// ADMIN MARKETPLACE MANAGEMENT ROUTES (requireAuth + marketplace.manage)
// =============================================================================

marketplaceRouter.post(
  '/admin/seed',
  requireAuth,
  requirePermission('marketplace.manage'),
  async (req: AuthRequest, res: Response) => {
    try {
      const forceUpdate = req.body?.forceUpdate === true;
      const result = await seedKenyaMarketplace({ forceUpdate });
      await recordAuditLog({
        actor: req.profile,
        action: 'marketplace.seed',
        entityType: 'marketplace_catalog',
        details: { forceUpdate, ...result },
        ipAddress: req.ip,
      });
      res.json({ ok: true, ...result });
    } catch (err) {
      handleRouteError(res, 'POST /api/marketplace/admin/seed', err);
    }
  }
);

marketplaceRouter.get(
  '/admin/services',
  requireAuth,
  requirePermission('marketplace.manage'),
  async (_req: AuthRequest, res: Response) => {
    try {
      const [categories, services] = await Promise.all([
        db.select().from(marketplaceCategories).orderBy(asc(marketplaceCategories.sortOrder)),
        db
          .select()
          .from(marketplaceServices)
          .orderBy(asc(marketplaceServices.categorySlug), asc(marketplaceServices.sortOrder), asc(marketplaceServices.title)),
      ]);
      res.json({ categories, services });
    } catch (err) {
      handleRouteError(res, 'GET /api/marketplace/admin/services', err);
    }
  }
);

marketplaceRouter.post(
  '/admin/services',
  requireAuth,
  requirePermission('marketplace.manage'),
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

      const pricingModel = ALLOWED_PRICING_MODELS.has(String(body.pricingModel))
        ? String(body.pricingModel)
        : 'custom_quote';
      const deliveryType = ALLOWED_DELIVERY_TYPES.has(String(body.deliveryType))
        ? String(body.deliveryType)
        : 'administrative_guidance';
      const feeNum = body.serviceFeeAmount !== '' && body.serviceFeeAmount != null ? Number(body.serviceFeeAmount) : null;
      const serviceFeeAmount = feeNum !== null && Number.isFinite(feeNum) && feeNum >= 0 ? feeNum.toFixed(2) : null;

      const [created] = await db
        .insert(marketplaceServices)
        .values({
          slug,
          title,
          categorySlug,
          subcategory: cleanText(body.subcategory, 100),
          summary,
          problemSolved: cleanText(body.problemSolved, 1500),
          howWeAssist: cleanText(body.howWeAssist, 1500),
          requirements: sanitizeStringArray(body.requirements, 20, 260),
          processSteps: sanitizeStringArray(body.processSteps, 15, 260),
          deliverables: sanitizeStringArray(body.deliverables, 15, 240),
          officialLinks: sanitizeOfficialLinks(body.officialLinks),
          faqs: sanitizeFaqs(body.faqs),
          relatedSlugs: sanitizeStringArray(body.relatedSlugs, 10, 140),
          seoTitle: cleanText(body.seoTitle, 140) || `${title} | BusinessHub Global`,
          seoDescription: cleanText(body.seoDescription, 280) || summary.slice(0, 160),
          keywords: sanitizeStringArray(body.keywords, 15, 100),
          pricingModel,
          serviceFeeAmount,
          govFeeNote:
            cleanText(body.govFeeNote, 600) ||
            'Official government or third-party statutory charges (if applicable) are paid directly by the client through the official portal and are strictly separate from BusinessHub Global assistance fees.',
          currency: body.currency === 'USD' ? 'USD' : 'KES',
          deliveryType,
          requiresLicense: Boolean(body.requiresLicense),
          licenseLabel: cleanText(body.licenseLabel, 140),
          disclaimer: cleanText(body.disclaimer, 1000),
          countyScope: body.countyScope === 'county_specific' ? 'county_specific' : 'national',
          availableCounties: sanitizeStringArray(body.availableCounties, 47, 60),
          isFeatured: Boolean(body.isFeatured),
          isAvailable: body.isAvailable !== false,
          researchVerifiedAt: new Date().toISOString().slice(0, 10),
          sortOrder: Number.isInteger(Number(body.sortOrder)) ? Number(body.sortOrder) : 100,
        })
        .returning();

      await recordAuditLog({
        actor: req.profile,
        action: 'marketplace.service.create',
        entityType: 'marketplace_services',
        entityId: created.id,
        details: { slug: created.slug, title: created.title },
        ipAddress: req.ip,
      });

      res.status(201).json({ service: created });
    } catch (err) {
      handleRouteError(res, 'POST /api/marketplace/admin/services', err);
    }
  }
);

marketplaceRouter.patch(
  '/admin/services/:id',
  requireAuth,
  requirePermission('marketplace.manage'),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid service ID.' });
        return;
      }
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const patch: Record<string, unknown> = { updatedAt: new Date() };

      if (body.title !== undefined) patch.title = cleanText(body.title, 180);
      if (body.categorySlug !== undefined) patch.categorySlug = cleanText(body.categorySlug, 80);
      if (body.subcategory !== undefined) patch.subcategory = cleanText(body.subcategory, 100);
      if (body.summary !== undefined) patch.summary = cleanText(body.summary, 600);
      if (body.problemSolved !== undefined) patch.problemSolved = cleanText(body.problemSolved, 1500);
      if (body.howWeAssist !== undefined) patch.howWeAssist = cleanText(body.howWeAssist, 1500);
      if (body.pricingModel !== undefined && ALLOWED_PRICING_MODELS.has(String(body.pricingModel))) {
        patch.pricingModel = String(body.pricingModel);
      }
      if (body.serviceFeeAmount !== undefined) {
        if (body.serviceFeeAmount === '' || body.serviceFeeAmount === null) {
          patch.serviceFeeAmount = null;
        } else {
          const feeNum = Number(body.serviceFeeAmount);
          if (Number.isFinite(feeNum) && feeNum >= 0) patch.serviceFeeAmount = feeNum.toFixed(2);
        }
      }
      if (body.currency !== undefined) patch.currency = body.currency === 'USD' ? 'USD' : 'KES';
      if (body.govFeeNote !== undefined) patch.govFeeNote = cleanText(body.govFeeNote, 600);
      if (body.deliveryType !== undefined && ALLOWED_DELIVERY_TYPES.has(String(body.deliveryType))) {
        patch.deliveryType = String(body.deliveryType);
      }
      if (body.requiresLicense !== undefined) patch.requiresLicense = Boolean(body.requiresLicense);
      if (body.licenseLabel !== undefined) patch.licenseLabel = cleanText(body.licenseLabel, 140);
      if (body.disclaimer !== undefined) patch.disclaimer = cleanText(body.disclaimer, 1000);
      if (body.officialLinks !== undefined) patch.officialLinks = sanitizeOfficialLinks(body.officialLinks);
      if (body.requirements !== undefined) patch.requirements = sanitizeStringArray(body.requirements, 20, 260);
      if (body.processSteps !== undefined) patch.processSteps = sanitizeStringArray(body.processSteps, 15, 260);
      if (body.deliverables !== undefined) patch.deliverables = sanitizeStringArray(body.deliverables, 15, 240);
      if (body.isFeatured !== undefined) patch.isFeatured = Boolean(body.isFeatured);
      if (body.isAvailable !== undefined) patch.isAvailable = Boolean(body.isAvailable);
      if (body.seoTitle !== undefined) patch.seoTitle = cleanText(body.seoTitle, 140);
      if (body.seoDescription !== undefined) patch.seoDescription = cleanText(body.seoDescription, 280);

      const [updated] = await db
        .update(marketplaceServices)
        .set(patch)
        .where(eq(marketplaceServices.id, id))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Service not found.' });
        return;
      }

      await recordAuditLog({
        actor: req.profile,
        action: 'marketplace.service.update',
        entityType: 'marketplace_services',
        entityId: id,
        details: { title: updated.title, isAvailable: updated.isAvailable, isFeatured: updated.isFeatured },
        ipAddress: req.ip,
      });

      res.json({ service: updated });
    } catch (err) {
      handleRouteError(res, 'PATCH /api/marketplace/admin/services/:id', err);
    }
  }
);

marketplaceRouter.delete(
  '/admin/services/:id',
  requireAuth,
  requirePermission('marketplace.manage'),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid service ID.' });
        return;
      }
      const [updated] = await db
        .update(marketplaceServices)
        .set({ isAvailable: false, updatedAt: new Date() })
        .where(eq(marketplaceServices.id, id))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'Service not found.' });
        return;
      }
      await recordAuditLog({
        actor: req.profile,
        action: 'marketplace.service.archive',
        entityType: 'marketplace_services',
        entityId: id,
        ipAddress: req.ip,
      });
      res.json({ ok: true, service: updated });
    } catch (err) {
      handleRouteError(res, 'DELETE /api/marketplace/admin/services/:id', err);
    }
  }
);

marketplaceRouter.post(
  '/admin/categories',
  requireAuth,
  requirePermission('marketplace.manage'),
  async (req: AuthRequest, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const name = cleanText(body.name, 140);
      const shortName = cleanText(body.shortName, 60) || name.slice(0, 40);
      const slug = sanitizeSlug(body.slug || shortName);
      if (!name || !slug) {
        res.status(400).json({ error: 'Category name and slug are required.' });
        return;
      }
      const sectorGroup = ALLOWED_SECTOR_GROUPS.has(String(body.sectorGroup))
        ? String(body.sectorGroup)
        : 'specialized';

      const [created] = await db
        .insert(marketplaceCategories)
        .values({
          slug,
          name,
          shortName,
          sectorGroup,
          description: cleanText(body.description, 400),
          iconKey: cleanText(body.iconKey, 40) || 'Layers',
          requiresComplianceNote: Boolean(body.requiresComplianceNote),
          sortOrder: Number.isInteger(Number(body.sortOrder)) ? Number(body.sortOrder) : 99,
          isActive: true,
        })
        .returning();

      res.status(201).json({ category: created });
    } catch (err) {
      handleRouteError(res, 'POST /api/marketplace/admin/categories', err);
    }
  }
);

marketplaceRouter.patch(
  '/admin/categories/:id',
  requireAuth,
  requirePermission('marketplace.manage'),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid category ID.' });
        return;
      }
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const patch: Record<string, unknown> = { updatedAt: new Date() };
      if (body.name !== undefined) patch.name = cleanText(body.name, 140);
      if (body.shortName !== undefined) patch.shortName = cleanText(body.shortName, 60);
      if (body.description !== undefined) patch.description = cleanText(body.description, 400);
      if (body.isActive !== undefined) patch.isActive = Boolean(body.isActive);

      const [updated] = await db
        .update(marketplaceCategories)
        .set(patch)
        .where(eq(marketplaceCategories.id, id))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'Category not found.' });
        return;
      }
      res.json({ category: updated });
    } catch (err) {
      handleRouteError(res, 'PATCH /api/marketplace/admin/categories/:id', err);
    }
  }
);

marketplaceRouter.get(
  '/admin/counties',
  requireAuth,
  requirePermission('marketplace.manage'),
  async (_req: AuthRequest, res: Response) => {
    try {
      const counties = await db.select().from(marketplaceCounties).orderBy(asc(marketplaceCounties.code));
      res.json({ counties });
    } catch (err) {
      handleRouteError(res, 'GET /api/marketplace/admin/counties', err);
    }
  }
);

marketplaceRouter.patch(
  '/admin/counties/:id',
  requireAuth,
  requirePermission('marketplace.manage'),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid county ID.' });
        return;
      }
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const patch: Record<string, unknown> = { updatedAt: new Date() };
      if (body.officialPortalUrl !== undefined) patch.officialPortalUrl = safeUrl(body.officialPortalUrl);
      if (body.onlineReadinessNote !== undefined) patch.onlineReadinessNote = cleanText(body.onlineReadinessNote, 800);
      if (body.servicesOffered !== undefined) patch.servicesOffered = sanitizeStringArray(body.servicesOffered, 15, 160);
      if (body.isActive !== undefined) patch.isActive = Boolean(body.isActive);

      const [updated] = await db
        .update(marketplaceCounties)
        .set(patch)
        .where(eq(marketplaceCounties.id, id))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'County not found.' });
        return;
      }
      await recordAuditLog({
        actor: req.profile,
        action: 'marketplace.county.update',
        entityType: 'marketplace_counties',
        entityId: id,
        details: { county: updated.name },
        ipAddress: req.ip,
      });
      res.json({ county: updated });
    } catch (err) {
      handleRouteError(res, 'PATCH /api/marketplace/admin/counties/:id', err);
    }
  }
);

marketplaceRouter.get(
  '/admin/providers',
  requireAuth,
  requirePermission('marketplace.manage'),
  async (_req: AuthRequest, res: Response) => {
    try {
      const providers = await db
        .select()
        .from(marketplaceProviders)
        .orderBy(desc(marketplaceProviders.createdAt));
      res.json({ providers });
    } catch (err) {
      handleRouteError(res, 'GET /api/marketplace/admin/providers', err);
    }
  }
);

marketplaceRouter.post(
  '/admin/providers',
  requireAuth,
  requirePermission('marketplace.manage'),
  async (req: AuthRequest, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const fullName = cleanText(body.fullName, 140);
      const categorySlug = cleanText(body.categorySlug, 80);
      const specialty = cleanText(body.specialty, 180);

      if (!fullName || !categorySlug || !specialty) {
        res.status(400).json({ error: 'Full name, category, and specialty are required.' });
        return;
      }

      const providerType = ALLOWED_PROVIDER_TYPES.has(String(body.providerType))
        ? String(body.providerType)
        : 'independent_pro';
      const requestedStatus = ALLOWED_VERIFY_STATUSES.has(String(body.verificationStatus))
        ? String(body.verificationStatus)
        : 'pending_verification';

      if (requestedStatus === 'verified' && !hasPermission(req.profile, 'marketplace.providers.verify')) {
        res.status(403).json({
          error: 'Forbidden: Only administrators authorized to verify providers can mark a provider as verified.',
        });
        return;
      }

      const [created] = await db
        .insert(marketplaceProviders)
        .values({
          providerRef: makeRef('PRO'),
          fullName,
          businessName: cleanText(body.businessName, 140),
          providerType,
          categorySlug,
          specialty,
          bio: cleanText(body.bio, 1200),
          qualifications: cleanText(body.qualifications, 600),
          licenseReference: cleanText(body.licenseReference, 160),
          portfolioUrl: safeUrl(body.portfolioUrl),
          countiesServed: sanitizeStringArray(body.countiesServed, 47, 60),
          languages: sanitizeStringArray(body.languages, 8, 40),
          pricingNote: cleanText(body.pricingNote, 120) || 'Request quote',
          consultationAvailable: body.consultationAvailable !== false,
          availabilityStatus:
            body.availabilityStatus === 'limited' || body.availabilityStatus === 'unavailable'
              ? body.availabilityStatus
              : 'available',
          verificationStatus: requestedStatus,
          verifiedBy: requestedStatus === 'verified' ? req.profile?.id ?? null : null,
          verifiedAt: requestedStatus === 'verified' ? new Date() : null,
          isPublic: Boolean(body.isPublic) && requestedStatus !== 'suspended',
        })
        .returning();

      await recordAuditLog({
        actor: req.profile,
        action: 'marketplace.provider.create',
        entityType: 'marketplace_providers',
        entityId: created.id,
        details: { providerRef: created.providerRef, verificationStatus: created.verificationStatus },
        ipAddress: req.ip,
      });

      res.status(201).json({ provider: created });
    } catch (err) {
      handleRouteError(res, 'POST /api/marketplace/admin/providers', err);
    }
  }
);

marketplaceRouter.patch(
  '/admin/providers/:id',
  requireAuth,
  requirePermission('marketplace.manage'),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid provider ID.' });
        return;
      }
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const patch: Record<string, unknown> = { updatedAt: new Date() };

      if (body.fullName !== undefined) patch.fullName = cleanText(body.fullName, 140);
      if (body.businessName !== undefined) patch.businessName = cleanText(body.businessName, 140);
      if (body.specialty !== undefined) patch.specialty = cleanText(body.specialty, 180);
      if (body.bio !== undefined) patch.bio = cleanText(body.bio, 1200);
      if (body.qualifications !== undefined) patch.qualifications = cleanText(body.qualifications, 600);
      if (body.licenseReference !== undefined) patch.licenseReference = cleanText(body.licenseReference, 160);
      if (body.pricingNote !== undefined) patch.pricingNote = cleanText(body.pricingNote, 120);
      if (body.providerType !== undefined && ALLOWED_PROVIDER_TYPES.has(String(body.providerType))) {
        patch.providerType = String(body.providerType);
      }
      if (body.countiesServed !== undefined) {
        patch.countiesServed = sanitizeStringArray(body.countiesServed, 47, 60);
      }
      if (body.availabilityStatus !== undefined) {
        patch.availabilityStatus =
          body.availabilityStatus === 'limited' || body.availabilityStatus === 'unavailable'
            ? body.availabilityStatus
            : 'available';
      }
      if (body.verificationStatus !== undefined && ALLOWED_VERIFY_STATUSES.has(String(body.verificationStatus))) {
        const nextStatus = String(body.verificationStatus);
        if (nextStatus === 'verified' && !hasPermission(req.profile, 'marketplace.providers.verify')) {
          res.status(403).json({
            error: 'Forbidden: Only authorized verifiers can mark a provider as verified.',
          });
          return;
        }
        patch.verificationStatus = nextStatus;
        if (nextStatus === 'verified') {
          patch.verifiedBy = req.profile?.id ?? null;
          patch.verifiedAt = new Date();
        }
        if (nextStatus === 'suspended') {
          patch.isPublic = false;
        }
      }
      if (body.isPublic !== undefined && patch.verificationStatus !== 'suspended') {
        patch.isPublic = Boolean(body.isPublic);
      }

      const [updated] = await db
        .update(marketplaceProviders)
        .set(patch)
        .where(eq(marketplaceProviders.id, id))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'Provider not found.' });
        return;
      }

      await recordAuditLog({
        actor: req.profile,
        action: 'marketplace.provider.update',
        entityType: 'marketplace_providers',
        entityId: id,
        details: { verificationStatus: updated.verificationStatus, isPublic: updated.isPublic },
        ipAddress: req.ip,
      });

      res.json({ provider: updated });
    } catch (err) {
      handleRouteError(res, 'PATCH /api/marketplace/admin/providers/:id', err);
    }
  }
);

marketplaceRouter.get(
  '/admin/requests',
  requireAuth,
  requirePermission('marketplace.manage'),
  async (_req: AuthRequest, res: Response) => {
    try {
      const requests = await db
        .select()
        .from(marketplaceRequests)
        .orderBy(desc(marketplaceRequests.createdAt))
        .limit(200);
      res.json({ requests });
    } catch (err) {
      handleRouteError(res, 'GET /api/marketplace/admin/requests', err);
    }
  }
);

marketplaceRouter.patch(
  '/admin/requests/:id',
  requireAuth,
  requirePermission('marketplace.manage'),
  async (req: AuthRequest, res: Response) => {
    try {
      const id = parsePositiveInt(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid request ID.' });
        return;
      }
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const patch: Record<string, unknown> = { updatedAt: new Date() };

      if (body.status !== undefined && ALLOWED_REQUEST_STATUSES.has(String(body.status))) {
        patch.status = String(body.status);
      }
      if (body.adminNotes !== undefined) {
        patch.adminNotes = cleanText(body.adminNotes, 2000);
      }
      if (body.providerId !== undefined) {
        patch.providerId = body.providerId ? parsePositiveInt(body.providerId) : null;
      }

      const [updated] = await db
        .update(marketplaceRequests)
        .set(patch)
        .where(eq(marketplaceRequests.id, id))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'Request not found.' });
        return;
      }

      await recordAuditLog({
        actor: req.profile,
        action: 'marketplace.request.update',
        entityType: 'marketplace_requests',
        entityId: id,
        details: { status: updated.status, providerId: updated.providerId },
        ipAddress: req.ip,
      });

      res.json({ request: updated });
    } catch (err) {
      handleRouteError(res, 'PATCH /api/marketplace/admin/requests/:id', err);
    }
  }
);
