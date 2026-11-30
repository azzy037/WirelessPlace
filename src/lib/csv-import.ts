/**
 * Price list CSV: format, validation and export. Pure (no DB) so it's testable.
 *
 * Import is two-step: validate everything, show a report, and only apply when
 * there are zero errors. Applying runs in one transaction (all or nothing).
 */
import Papa from "papaparse";

export const CSV_COLUMNS = [
  "device_type",
  "brand",
  "model",
  "model_slug",
  "release_year",
  "issue",
  "tier",
  "price",
  "price_min",
  "price_max",
  "eta_minutes",
  "warranty_days",
  "free_glass",
  "needs_diagnostic",
  "available",
] as const;

const REQUIRED = ["device_type", "brand", "model", "issue", "tier"] as const;

export const MAX_ROWS = 5000;
export const MAX_BYTES = 2 * 1024 * 1024;

export type ImportContext = {
  deviceTypes: { id: number; slug: string; name: string }[];
  brands: { id: number; slug: string; name: string }[];
  issues: { id: number; slug: string; name: string }[];
  tiers: { id: number; slug: string; name: string; defaultWarrantyDays: number }[];
  models: { id: number; slug: string; name: string; brandId: number; deviceTypeId: number }[];
  freeGlassDefault: boolean;
};

export type NewModel = { key: string; slug: string; name: string; brandId: number; deviceTypeId: number; releaseYear: number | null };

export type ImportRow = {
  line: number;
  /** existing model id, or the key of a NewModel to be created */
  modelId: number | null;
  newModelKey: string | null;
  issueId: number;
  tierId: number;
  price: number | null;
  priceMin: number | null;
  priceMax: number | null;
  etaMinutes: number;
  warrantyDays: number;
  includesFreeGlass: boolean;
  needsDiagnostic: boolean;
  available: boolean;
  label: string;
};

export type ImportReport = {
  rows: ImportRow[];
  errors: { line: number; message: string }[];
  newModels: NewModel[];
  totalRows: number;
};

export function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/["'()]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

const norm = (s: string) => s.trim().toLowerCase();

function matchBySlugOrName<T extends { slug: string; name: string }>(list: T[], value: string): T | undefined {
  const v = norm(value);
  return list.find((x) => x.slug === v || norm(x.name) === v || x.slug === slugify(value));
}

/** "$1,299.50" -> 129950 cents. Blank -> null. Invalid -> NaN. */
export function parseMoney(v: string | undefined): number | null {
  const s = (v ?? "").trim().replace(/[$,\s]/g, "");
  if (!s) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return NaN;
  return Math.round(parseFloat(s) * 100);
}

function parseIntField(v: string | undefined): number | null {
  const s = (v ?? "").trim();
  if (!s) return null;
  if (!/^\d+$/.test(s)) return NaN;
  return parseInt(s, 10);
}

/** yes/no/true/false/1/0/y/n. Blank -> null (use default). Invalid -> undefined. */
export function parseBool(v: string | undefined): boolean | null | undefined {
  const s = norm(v ?? "");
  if (!s) return null;
  if (["yes", "y", "true", "1", "x"].includes(s)) return true;
  if (["no", "n", "false", "0"].includes(s)) return false;
  return undefined;
}

export function validateImport(csvText: string, ctx: ImportContext): ImportReport {
  const errors: ImportReport["errors"] = [];
  const rows: ImportRow[] = [];
  const newModels = new Map<string, NewModel>();

  if (csvText.length > MAX_BYTES) {
    return { rows, errors: [{ line: 0, message: "File is larger than 2 MB." }], newModels: [], totalRows: 0 };
  }
  const text = csvText.replace(/^﻿/, ""); // Excel BOM
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim().toLowerCase().replace(/\s+/g, "_"),
  });

  const headers = parsed.meta.fields ?? [];
  const missing = REQUIRED.filter((c) => !headers.includes(c));
  if (missing.length) {
    return { rows, errors: [{ line: 1, message: `Missing column(s): ${missing.join(", ")}. Download the template for the right format.` }], newModels: [], totalRows: 0 };
  }
  if (!headers.includes("price") && !(headers.includes("price_min") && headers.includes("price_max"))) {
    return { rows, errors: [{ line: 1, message: "Need a price column (or price_min and price_max)." }], newModels: [], totalRows: 0 };
  }
  for (const e of parsed.errors) errors.push({ line: (e.row ?? 0) + 2, message: `CSV format problem: ${e.message}` });
  if (parsed.data.length > MAX_ROWS) {
    return { rows, errors: [{ line: 0, message: `Too many rows (${parsed.data.length}). Max ${MAX_ROWS}.` }], newModels: [], totalRows: parsed.data.length };
  }

  const seen = new Map<string, number>();

  parsed.data.forEach((raw, i) => {
    const line = i + 2; // header is line 1
    const rowErrors: string[] = [];
    const get = (k: string) => (raw[k] ?? "").trim();

    const type = matchBySlugOrName(ctx.deviceTypes, get("device_type"));
    if (!type) rowErrors.push(`Unknown device_type "${get("device_type")}" (use: ${ctx.deviceTypes.map((d) => d.slug).join(", ")})`);
    const brand = matchBySlugOrName(ctx.brands, get("brand"));
    if (!brand) rowErrors.push(`Unknown brand "${get("brand")}" (use: ${ctx.brands.map((b) => b.name).join(", ")}, or add it in Catalog first)`);
    const issue = matchBySlugOrName(ctx.issues, get("issue"));
    if (!issue) rowErrors.push(`Unknown issue "${get("issue")}"`);
    const tier = matchBySlugOrName(ctx.tiers, get("tier") || "standard");
    if (!tier) rowErrors.push(`Unknown tier "${get("tier")}" (use: ${ctx.tiers.map((t) => t.slug).join(", ")})`);

    const modelName = get("model");
    if (!modelName) rowErrors.push("Model is empty");
    if (modelName.length > 80) rowErrors.push("Model name too long");

    const price = parseMoney(raw.price);
    const priceMin = parseMoney(raw.price_min);
    const priceMax = parseMoney(raw.price_max);
    if (Number.isNaN(price)) rowErrors.push(`Bad price "${get("price")}"`);
    if (Number.isNaN(priceMin)) rowErrors.push(`Bad price_min "${get("price_min")}"`);
    if (Number.isNaN(priceMax)) rowErrors.push(`Bad price_max "${get("price_max")}"`);

    const eta = parseIntField(raw.eta_minutes);
    if (Number.isNaN(eta)) rowErrors.push(`Bad eta_minutes "${get("eta_minutes")}" (whole minutes)`);
    const warranty = parseIntField(raw.warranty_days);
    if (Number.isNaN(warranty)) rowErrors.push(`Bad warranty_days "${get("warranty_days")}"`);
    const year = parseIntField(raw.release_year);
    if (Number.isNaN(year) || (year != null && (year < 2000 || year > 2100))) rowErrors.push(`Bad release_year "${get("release_year")}"`);

    const glass = parseBool(raw.free_glass);
    const diag = parseBool(raw.needs_diagnostic);
    const avail = parseBool(raw.available);
    if (glass === undefined) rowErrors.push(`free_glass must be yes or no`);
    if (diag === undefined) rowErrors.push(`needs_diagnostic must be yes or no`);
    if (avail === undefined) rowErrors.push(`available must be yes or no`);

    const needsDiagnostic = diag ?? false;
    const available = avail ?? true;
    const hasPrice = price != null && !Number.isNaN(price);
    const hasMin = priceMin != null && !Number.isNaN(priceMin);
    const hasMax = priceMax != null && !Number.isNaN(priceMax);
    if (hasPrice && (hasMin || hasMax)) rowErrors.push("Use either price OR price_min/price_max, not both");
    if (hasMin !== hasMax) rowErrors.push("Ranges need both price_min and price_max");
    if (hasMin && hasMax && priceMin! > priceMax!) rowErrors.push("price_min is higher than price_max");
    const badMoney = [price, priceMin, priceMax].some((v) => Number.isNaN(v));
    if (!badMoney && available && !needsDiagnostic && !hasPrice && !(hasMin && hasMax)) rowErrors.push("No price. Add a price, or set needs_diagnostic=yes, or available=no");
    if ((hasPrice && price! > 1_000_000) || (hasMax && priceMax! > 1_000_000)) rowErrors.push("Price looks too high (over $10,000)");
    if (eta != null && !Number.isNaN(eta) && eta > 60 * 24 * 30) rowErrors.push("eta_minutes over 30 days");

    // Resolve the model (existing or new).
    let modelId: number | null = null;
    let newModelKey: string | null = null;
    if (type && brand && modelName) {
      const slug = get("model_slug") ? slugify(get("model_slug")) : slugify(modelName);
      const existing =
        ctx.models.find((m) => m.slug === slug) ??
        ctx.models.find((m) => norm(m.name) === norm(modelName) && m.brandId === brand.id);
      if (existing) {
        if (existing.deviceTypeId !== type.id) rowErrors.push(`"${modelName}" already exists as a different device type`);
        modelId = existing.id;
      } else if (!slug) {
        rowErrors.push("Model name has no letters or numbers");
      } else {
        newModelKey = slug;
        if (!newModels.has(slug)) newModels.set(slug, { key: slug, slug, name: modelName, brandId: brand.id, deviceTypeId: type.id, releaseYear: year && !Number.isNaN(year) ? year : null });
      }
    }

    if (issue && tier && (modelId || newModelKey)) {
      const k = `${modelId ?? newModelKey}|${issue.id}|${tier.id}`;
      const dup = seen.get(k);
      if (dup) rowErrors.push(`Duplicate of line ${dup} (same model, issue and tier)`);
      else seen.set(k, line);
    }

    if (rowErrors.length) {
      for (const m of rowErrors) errors.push({ line, message: m });
      return;
    }

    rows.push({
      line,
      modelId,
      newModelKey,
      issueId: issue!.id,
      tierId: tier!.id,
      price: hasPrice ? price : null,
      priceMin: hasMin ? priceMin : null,
      priceMax: hasMax ? priceMax : null,
      etaMinutes: eta ?? 60,
      warrantyDays: warranty ?? tier!.defaultWarrantyDays,
      includesFreeGlass: glass ?? (type!.slug === "phone" ? ctx.freeGlassDefault : false),
      needsDiagnostic,
      available,
      label: `${modelName} · ${issue!.name} · ${tier!.name}`,
    });
  });

  if (parsed.data.length === 0) errors.push({ line: 0, message: "The file has no data rows." });

  return { rows, errors, newModels: [...newModels.values()], totalRows: parsed.data.length };
}

// ---------- Export ----------

export type ExportRow = {
  deviceType: string;
  brand: string;
  model: string;
  modelSlug: string;
  releaseYear: number | null;
  issue: string;
  tier: string;
  price: number | null;
  priceMin: number | null;
  priceMax: number | null;
  etaMinutes: number;
  warrantyDays: number;
  includesFreeGlass: boolean;
  needsDiagnostic: boolean;
  available: boolean;
};

const dollars = (c: number | null) => (c == null ? "" : (c / 100).toFixed(2).replace(/\.00$/, ""));
const yn = (b: boolean) => (b ? "yes" : "no");

export function toCsv(rows: ExportRow[]): string {
  return Papa.unparse(
    {
    fields: [...CSV_COLUMNS],
    data: rows.map((r) => [
      r.deviceType,
      r.brand,
      r.model,
      r.modelSlug,
      r.releaseYear ?? "",
      r.issue,
      r.tier,
      dollars(r.price),
      dollars(r.priceMin),
      dollars(r.priceMax),
      r.etaMinutes,
      r.warrantyDays,
      yn(r.includesFreeGlass),
      yn(r.needsDiagnostic),
      yn(r.available),
    ]),
  },
    { newline: "\n" },
  );
}

export const TEMPLATE_CSV = `${CSV_COLUMNS.join(",")}
phone,Apple,iPhone 15,iphone-15,2023,screen-replacement,standard,149,,,45,90,yes,no,yes
phone,Apple,iPhone 15,iphone-15,2023,screen-replacement,original,229,,,45,365,yes,no,yes
phone,Apple,iPhone 15,iphone-15,2023,camera-repair,standard,,59,129,60,90,yes,no,yes
phone,Apple,iPhone 15,iphone-15,2023,water-damage-repair,standard,,,,1440,0,no,yes,yes
phone,Samsung,Galaxy A16 5G,galaxy-a16,2024,back-glass-repair,standard,,,,,,no,no,no
tablet,Apple,iPad (10th gen),ipad-10th-gen,2022,screen-replacement,standard,149,,,1440,90,no,no,yes
`;
