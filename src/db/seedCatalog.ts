import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { serviceCategories, servicePackages, services } from './schema.ts';
import { SERVICE_DIVISIONS } from '../data/servicesData.ts';
import { PRICING_PACKAGES } from '../data/companyData.ts';

function parseSamplePrice(priceText: string): string | null {
  const cleaned = priceText.replace(/[^0-9.]/g, '');
  if (!cleaned) return null;
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed.toFixed(2) : null;
}

/**
 * Idempotently seeds ONLY the static BusinessHub catalog (18 divisions, sub-services, packages).
 * Never inserts fake client accounts, fake invoices, or mock projects.
 */
export async function syncCatalogTables(): Promise<{
  categories: number;
  services: number;
  packages: number;
}> {
  let categoryCount = 0;
  let serviceCount = 0;
  let packageCount = 0;

  for (let i = 0; i < SERVICE_DIVISIONS.length; i += 1) {
    const div = SERVICE_DIVISIONS[i];
    const [cat] = await db
      .insert(serviceCategories)
      .values({
        code: div.code,
        slug: div.slug,
        name: div.name,
        cluster: div.cluster,
        description: div.description,
        sortOrder: i,
      })
      .onConflictDoUpdate({
        target: serviceCategories.code,
        set: {
          name: div.name,
          cluster: div.cluster,
          description: div.description,
          sortOrder: i,
        },
      })
      .returning();

    if (!cat) continue;
    categoryCount += 1;

    for (const sub of div.subServices) {
      const uniqueSlug = `${div.code.toLowerCase()}-${sub.id}`;
      await db
        .insert(services)
        .values({
          categoryId: cat.id,
          slug: uniqueSlug,
          name: sub.name,
          summary: sub.summary,
          typicalDuration: sub.typicalDuration,
          pricingModel: sub.pricingModel,
          isActive: true,
        })
        .onConflictDoUpdate({
          target: services.slug,
          set: {
            categoryId: cat.id,
            name: sub.name,
            summary: sub.summary,
            typicalDuration: sub.typicalDuration,
            pricingModel: sub.pricingModel,
          },
        });
      serviceCount += 1;
    }
  }

  for (const pkg of PRICING_PACKAGES) {
    const existing = await db
      .select({ id: servicePackages.id })
      .from(servicePackages)
      .where(eq(servicePackages.slug, pkg.id));

    if (existing.length === 0) {
      await db.insert(servicePackages).values({
        slug: pkg.id,
        name: pkg.name,
        audience: pkg.audience,
        description: pkg.description,
        billingModel: pkg.model,
        priceAmount: parseSamplePrice(pkg.samplePrice),
        currency: 'USD',
        durationLabel: pkg.slaNote,
        includedServices: pkg.features,
        deliverables: pkg.features,
        revisionAllowance: pkg.model === 'enterprise' ? 5 : 2,
        supportLevel: pkg.model === 'annual' || pkg.model === 'enterprise' ? 'Priority SLA' : 'Standard business hours',
        renewalTerms: pkg.model === 'monthly' ? 'Monthly rolling' : pkg.model === 'annual' ? 'Annual agreement' : 'One-time engagement',
        isActive: true,
      });
    }
    packageCount += 1;
  }

  return { categories: categoryCount, services: serviceCount, packages: packageCount };
}
