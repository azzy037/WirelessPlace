import "server-only";
import { db } from "./db";
import type { IssueInfo, PriceRow, TierInfo } from "./pricing";

export type CatalogModel = {
  id: number;
  slug: string;
  name: string;
  brandSlug: string;
  typeSlug: string;
  year: number | null;
  aliases: string;
};

export type Catalog = {
  deviceTypes: { slug: string; name: string }[];
  brands: { slug: string; name: string }[];
  models: CatalogModel[];
  issues: (IssueInfo & { description: string })[];
  tiers: TierInfo[];
};

/** Newest first; within a year, "Pro Max" > "Pro" > base by name. */
export function sortModels<T extends { year: number | null; name: string }>(models: T[]): T[] {
  return [...models].sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || b.name.localeCompare(a.name, "en", { numeric: true }));
}

export async function getCatalog(): Promise<Catalog> {
  const [deviceTypes, brands, models, issues, tiers] = await Promise.all([
    db.deviceType.findMany({ orderBy: { sortOrder: "asc" } }),
    db.brand.findMany({ orderBy: { sortOrder: "asc" } }),
    db.model.findMany({ where: { active: true }, include: { brand: true, deviceType: true } }),
    db.issue.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    db.repairTier.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  return {
    deviceTypes: deviceTypes.map((d) => ({ slug: d.slug, name: d.name })),
    brands: brands.map((b) => ({ slug: b.slug, name: b.name })),
    models: sortModels(
      models.map((m) => ({
        id: m.id,
        slug: m.slug,
        name: m.name,
        brandSlug: m.brand.slug,
        typeSlug: m.deviceType.slug,
        year: m.releaseYear,
        aliases: m.aliases,
      })),
    ),
    issues: issues.map((i) => ({
      slug: i.slug,
      name: i.name,
      label: i.label,
      description: i.description,
      appliesTo: i.appliesTo.split(",").map((s) => s.trim()).filter(Boolean),
    })),
    tiers: tiers.map((t) => ({ slug: t.slug, name: t.name, description: t.description, sortOrder: t.sortOrder })),
  };
}

type DbPriceRow = Awaited<ReturnType<typeof db.repairPrice.findMany<{ include: { issue: true; tier: true } }>>>[number];

export function toPriceRow(r: DbPriceRow): PriceRow {
  return {
    issueSlug: r.issue.slug,
    tierSlug: r.tier.slug,
    price: r.price,
    priceMin: r.priceMin,
    priceMax: r.priceMax,
    etaMinutes: r.etaMinutes,
    warrantyDays: r.warrantyDays,
    includesFreeGlass: r.includesFreeGlass,
    needsDiagnostic: r.needsDiagnostic,
    available: r.available,
    isPlaceholder: r.isPlaceholder,
  };
}

export async function getModelPrices(modelId: number): Promise<PriceRow[]> {
  const rows = await db.repairPrice.findMany({ where: { modelId }, include: { issue: true, tier: true } });
  return rows.map(toPriceRow);
}

export async function getModelBySlug(slug: string) {
  return db.model.findFirst({ where: { slug, active: true }, include: { brand: true, deviceType: true } });
}

export type IssueSummary = {
  slug: string;
  name: string;
  label: string;
  description: string;
  appliesTo: string[];
  fromCents: number | null;
  /** Median ETA across models (quotable rows only). */
  typicalEtaMinutes: number | null;
  minWarrantyDays: number | null;
  maxWarrantyDays: number | null;
  anyFreeGlass: boolean;
  modelCount: number;
};

function median(nums: number[]) {
  if (!nums.length) return null;
  const s = [...nums].sort((a, b) => a - b);
  return s[Math.floor((s.length - 1) / 2)];
}

/** "From $X", typical ETA and warranty per issue across all active models. */
export async function getIssueSummaries(): Promise<IssueSummary[]> {
  const [issues, rows] = await Promise.all([
    db.issue.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    db.repairPrice.findMany({ where: { available: true, needsDiagnostic: false, model: { active: true } } }),
  ]);
  return issues.map((i) => {
    const r = rows.filter((x) => x.issueId === i.id && (x.price != null || (x.priceMin != null && x.priceMax != null)));
    const mins = r.map((x) => x.price ?? Math.min(x.priceMin!, x.priceMax!));
    return {
      slug: i.slug,
      name: i.name,
      label: i.label,
      description: i.description,
      appliesTo: i.appliesTo.split(",").map((s) => s.trim()),
      fromCents: mins.length ? Math.min(...mins) : null,
      typicalEtaMinutes: median(r.map((x) => x.etaMinutes)),
      minWarrantyDays: r.length ? Math.min(...r.map((x) => x.warrantyDays)) : null,
      maxWarrantyDays: r.length ? Math.max(...r.map((x) => x.warrantyDays)) : null,
      anyFreeGlass: r.some((x) => x.includesFreeGlass),
      modelCount: new Set(r.map((x) => x.modelId)).size,
    };
  });
}

export async function getEstimatorProps() {
  const { getSettings, pricingSettingsFrom } = await import("./settings");
  const [catalog, settings] = await Promise.all([getCatalog(), getSettings()]);
  return {
    catalog,
    settings: { ...pricingSettingsFrom(settings), shopWhileRepairMaxMinutes: settings.shopWhileRepairMaxMinutes },
  };
}

/** Model+issue combos that deserve a landing page (quotable price exists). */
export async function getRepairPageCombos() {
  const rows = await db.repairPrice.findMany({
    where: { available: true, needsDiagnostic: false, model: { active: true }, issue: { active: true } },
    select: { model: { select: { slug: true, name: true, releaseYear: true, brand: { select: { name: true, slug: true } } } }, issue: { select: { slug: true, name: true, sortOrder: true } }, price: true, priceMin: true },
  });
  const seen = new Map<string, { modelSlug: string; modelName: string; year: number | null; brand: string; issueSlug: string; issueName: string; sortOrder: number }>();
  for (const r of rows) {
    if (r.price == null && r.priceMin == null) continue;
    const slug = `${r.model.slug}-${r.issue.slug}`;
    if (!seen.has(slug))
      seen.set(slug, { modelSlug: r.model.slug, modelName: r.model.name, year: r.model.releaseYear, brand: r.model.brand.name, issueSlug: r.issue.slug, issueName: r.issue.name, sortOrder: r.issue.sortOrder });
  }
  return [...seen.entries()].map(([slug, v]) => ({ slug, ...v }));
}

/** Split "iphone-14-pro-screen-replacement" into model + issue by matching known issue slugs. */
export async function resolveRepairSlug(slug: string) {
  const issues = await db.issue.findMany({ where: { active: true } });
  const issue = issues.sort((a, b) => b.slug.length - a.slug.length).find((i) => slug.endsWith(`-${i.slug}`));
  if (!issue) return null;
  const modelSlug = slug.slice(0, -(issue.slug.length + 1));
  const model = await getModelBySlug(modelSlug);
  if (!model) return null;
  return { model, issue };
}
