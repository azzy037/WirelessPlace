/**
 * Repair pricing: the ONE place estimate logic lives.
 *
 * Pure functions only (no database, no React), so the same code runs in the
 * browser for instant estimates and on the server, where bookings recompute
 * the estimate from the database instead of trusting the client.
 *
 * Money is integer cents. Durations are minutes.
 */

export type PriceRow = {
  issueSlug: string;
  tierSlug: string;
  price: number | null;
  priceMin: number | null;
  priceMax: number | null;
  etaMinutes: number;
  warrantyDays: number;
  includesFreeGlass: boolean;
  needsDiagnostic: boolean;
  available: boolean;
  isPlaceholder?: boolean;
};

export type TierInfo = { slug: string; name: string; description: string; sortOrder: number };
export type IssueInfo = { slug: string; name: string; label: string; appliesTo: string[] };

export type PricingSettings = {
  multiRepairDiscountType: "none" | "flat" | "percent";
  /** cents for flat, whole percent for percent */
  multiRepairDiscountValue: number;
  diagnosticFeeCents: number;
};

export type Selection = { issueSlug: string; tierSlug?: string | null };

export type IssueAvailability = "priced" | "diagnostic" | "unsupported";

export type TierOption = {
  tier: TierInfo;
  min: number;
  max: number;
  etaMinutes: number;
  warrantyDays: number;
  includesFreeGlass: boolean;
};

export type EstimateLine =
  | {
      kind: "priced";
      issueSlug: string;
      issueName: string;
      tierSlug: string;
      tierName: string;
      /** Only one tier exists, so the tier name is not worth showing. */
      singleTier: boolean;
      min: number;
      max: number;
      etaMinutes: number;
      warrantyDays: number;
      includesFreeGlass: boolean;
      isPlaceholder: boolean;
    }
  | { kind: "diagnostic"; issueSlug: string; issueName: string }
  | { kind: "unsupported"; issueSlug: string; issueName: string };

export type Estimate = {
  /** ok: at least one priced repair. diagnostic_only / unsupported_only: nothing priceable. */
  status: "ok" | "diagnostic_only" | "unsupported_only" | "empty";
  lines: EstimateLine[];
  subtotalMin: number;
  subtotalMax: number;
  discountMin: number;
  discountMax: number;
  totalMin: number;
  totalMax: number;
  isRange: boolean;
  /** Sum of priced repair ETAs; null when nothing is priced. */
  etaMinutes: number | null;
  /** Shortest warranty across priced repairs (the conservative number to quote). */
  warrantyDays: number | null;
  includesFreeGlass: boolean;
  needsDiagnostic: boolean;
  hasPlaceholderPrices: boolean;
  diagnosticFeeCents: number;
};

export const DEFAULT_SETTINGS: PricingSettings = {
  multiRepairDiscountType: "none",
  multiRepairDiscountValue: 0,
  diagnosticFeeCents: 0,
};

// ---------------------------------------------------------------------------
// Row-level helpers
// ---------------------------------------------------------------------------

function hasFixedPrice(r: PriceRow) {
  return r.price != null;
}
function hasRange(r: PriceRow) {
  return r.priceMin != null && r.priceMax != null;
}

/** A row the customer can actually be quoted from. */
export function isQuotable(r: PriceRow) {
  return r.available && !r.needsDiagnostic && (hasFixedPrice(r) || hasRange(r));
}

/** Price bounds for a quotable row. Fixed price => min === max. */
export function rowBounds(r: PriceRow): { min: number; max: number } {
  if (hasFixedPrice(r)) return { min: r.price!, max: r.price! };
  const a = r.priceMin!;
  const b = r.priceMax!;
  return { min: Math.min(a, b), max: Math.max(a, b) };
}

/** Base price lookup for (model, issue, tier). Rows are already scoped to one model. */
export function basePrice(rows: PriceRow[], issueSlug: string, tierSlug: string) {
  const row = rows.find((r) => r.issueSlug === issueSlug && r.tierSlug === tierSlug);
  if (!row || !isQuotable(row)) return null;
  return rowBounds(row);
}

export function issueAvailability(
  rows: PriceRow[],
  issue: IssueInfo,
  deviceTypeSlug: string,
): IssueAvailability {
  if (!issue.appliesTo.includes(deviceTypeSlug)) return "unsupported";
  const forIssue = rows.filter((r) => r.issueSlug === issue.slug);
  if (forIssue.length > 0 && forIssue.every((r) => !r.available)) return "unsupported";
  if (forIssue.some(isQuotable)) return "priced";
  // No rows at all, or only "needs diagnostic" rows: free diagnostic.
  return "diagnostic";
}

/** Tier choices for one issue on one model, in tier order. */
export function tierOptions(rows: PriceRow[], issueSlug: string, tiers: TierInfo[]): TierOption[] {
  const sorted = [...tiers].sort((a, b) => a.sortOrder - b.sortOrder);
  const out: TierOption[] = [];
  for (const tier of sorted) {
    const row = rows.find((r) => r.issueSlug === issueSlug && r.tierSlug === tier.slug);
    if (!row || !isQuotable(row)) continue;
    out.push({
      tier,
      ...rowBounds(row),
      etaMinutes: row.etaMinutes,
      warrantyDays: row.warrantyDays,
      includesFreeGlass: row.includesFreeGlass,
    });
  }
  return out;
}

/** Lowest quotable price for an issue across rows (for "from $X" cards). */
export function fromPrice(rows: PriceRow[], issueSlug?: string): number | null {
  let best: number | null = null;
  for (const r of rows) {
    if (issueSlug && r.issueSlug !== issueSlug) continue;
    if (!isQuotable(r)) continue;
    const { min } = rowBounds(r);
    if (best === null || min < best) best = min;
  }
  return best;
}

// ---------------------------------------------------------------------------
// Estimate
// ---------------------------------------------------------------------------

export function computeEstimate(input: {
  deviceTypeSlug: string;
  issues: IssueInfo[];
  tiers: TierInfo[];
  rows: PriceRow[];
  selections: Selection[];
  settings?: PricingSettings;
}): Estimate {
  const settings = input.settings ?? DEFAULT_SETTINGS;
  const issueMap = new Map(input.issues.map((i) => [i.slug, i]));
  const seen = new Set<string>();
  const lines: EstimateLine[] = [];

  for (const sel of input.selections) {
    if (seen.has(sel.issueSlug)) continue; // ignore duplicate selections
    seen.add(sel.issueSlug);
    const issue = issueMap.get(sel.issueSlug);
    if (!issue) continue; // unknown issue slug: drop silently

    const availability = issueAvailability(input.rows, issue, input.deviceTypeSlug);
    if (availability === "unsupported") {
      lines.push({ kind: "unsupported", issueSlug: issue.slug, issueName: issue.name });
      continue;
    }
    if (availability === "diagnostic") {
      lines.push({ kind: "diagnostic", issueSlug: issue.slug, issueName: issue.name });
      continue;
    }

    const options = tierOptions(input.rows, issue.slug, input.tiers);
    const chosen = options.find((o) => o.tier.slug === sel.tierSlug) ?? options[0];
    const row = input.rows.find((r) => r.issueSlug === issue.slug && r.tierSlug === chosen.tier.slug)!;
    lines.push({
      kind: "priced",
      issueSlug: issue.slug,
      issueName: issue.name,
      tierSlug: chosen.tier.slug,
      tierName: chosen.tier.name,
      singleTier: options.length === 1,
      min: chosen.min,
      max: chosen.max,
      etaMinutes: chosen.etaMinutes,
      warrantyDays: chosen.warrantyDays,
      includesFreeGlass: chosen.includesFreeGlass,
      isPlaceholder: !!row.isPlaceholder,
    });
  }

  const priced = lines.filter((l): l is Extract<EstimateLine, { kind: "priced" }> => l.kind === "priced");
  const subtotalMin = priced.reduce((s, l) => s + l.min, 0);
  const subtotalMax = priced.reduce((s, l) => s + l.max, 0);
  const { discountMin, discountMax } = multiRepairDiscount(priced, settings);

  let status: Estimate["status"] = "ok";
  if (lines.length === 0) status = "empty";
  else if (priced.length === 0) status = lines.some((l) => l.kind === "diagnostic") ? "diagnostic_only" : "unsupported_only";

  const totalMin = Math.max(0, subtotalMin - discountMin);
  const totalMax = Math.max(0, subtotalMax - discountMax);

  return {
    status,
    lines,
    subtotalMin,
    subtotalMax,
    discountMin,
    discountMax,
    totalMin,
    totalMax,
    isRange: totalMin !== totalMax,
    etaMinutes: priced.length ? priced.reduce((s, l) => s + l.etaMinutes, 0) : null,
    warrantyDays: priced.length ? Math.min(...priced.map((l) => l.warrantyDays)) : null,
    includesFreeGlass: priced.some((l) => l.includesFreeGlass),
    needsDiagnostic: lines.some((l) => l.kind === "diagnostic"),
    hasPlaceholderPrices: priced.some((l) => l.isPlaceholder),
    diagnosticFeeCents: settings.diagnosticFeeCents,
  };
}

/**
 * Multi-repair discount: the most expensive repair is full price; every
 * additional priced repair gets the discount. A flat discount never makes a
 * repair cost less than $0.
 */
export function multiRepairDiscount(
  priced: { min: number; max: number }[],
  settings: PricingSettings,
): { discountMin: number; discountMax: number } {
  if (priced.length < 2 || settings.multiRepairDiscountType === "none" || settings.multiRepairDiscountValue <= 0) {
    return { discountMin: 0, discountMax: 0 };
  }
  const extras = [...priced].sort((a, b) => b.max - a.max || b.min - a.min).slice(1);
  let discountMin = 0;
  let discountMax = 0;
  for (const l of extras) {
    if (settings.multiRepairDiscountType === "flat") {
      discountMin += Math.min(settings.multiRepairDiscountValue, l.min);
      discountMax += Math.min(settings.multiRepairDiscountValue, l.max);
    } else {
      const pct = Math.min(100, settings.multiRepairDiscountValue);
      discountMin += Math.round((l.min * pct) / 100);
      discountMax += Math.round((l.max * pct) / 100);
    }
  }
  return { discountMin, discountMax };
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

export function formatMoney(cents: number): string {
  const dollars = cents / 100;
  return Number.isInteger(dollars) ? `$${dollars.toLocaleString("en-US")}` : `$${dollars.toFixed(2)}`;
}

export function formatPrice(min: number, max: number): string {
  return min === max ? formatMoney(min) : `${formatMoney(min)}–${formatMoney(max)}`;
}

/** "30 min", "1 hr", "1.5 hrs", "Same day", "1 business day", "2 business days". */
export function formatEta(minutes: number): string {
  if (minutes <= 0) return "Varies";
  if (minutes < 60) return `${Math.max(5, Math.round(minutes / 5) * 5)} min`;
  if (minutes <= 300) {
    const hrs = Math.round((minutes / 60) * 2) / 2;
    return hrs === 1 ? "1 hr" : `${hrs} hrs`;
  }
  if (minutes < 1440) return "Same day";
  const days = Math.ceil(minutes / 1440);
  return days === 1 ? "1 business day" : `${days} business days`;
}

/** "Ready in about 1 hr" / "Ready same day" / "Ready in about 2 business days". */
export function readyLabel(minutes: number | null): string {
  if (minutes == null || minutes <= 0) return "Time depends on diagnostic";
  const eta = formatEta(minutes);
  if (eta === "Same day") return "Ready same day";
  return `Ready in about ${eta}`;
}

export function formatWarranty(days: number): string {
  if (days <= 0) return "No warranty";
  if (days % 365 === 0) return `${days / 365}-year warranty`;
  return `${days}-day warranty`;
}

export function shopWhileRepairEligible(estimate: Estimate, thresholdMinutes: number): boolean {
  return (
    estimate.status === "ok" &&
    !estimate.needsDiagnostic &&
    estimate.etaMinutes != null &&
    estimate.etaMinutes <= thresholdMinutes
  );
}

/** Text for the "Text us this quote" sms: link. No customer data, only the quote. */
export function quoteMessage(modelName: string, estimate: Estimate): string {
  const parts: string[] = [`Hi Wireless Place! I got an online estimate for my ${modelName}:`];
  for (const l of estimate.lines) {
    if (l.kind === "priced") {
      const tier = l.singleTier ? "" : ` (${l.tierName})`;
      parts.push(`- ${l.issueName}${tier}: ${formatPrice(l.min, l.max)}`);
    } else if (l.kind === "diagnostic") {
      parts.push(`- ${l.issueName}: needs diagnostic`);
    } else {
      parts.push(`- ${l.issueName}: not listed online`);
    }
  }
  if (estimate.status === "ok") {
    if (estimate.discountMax > 0) parts.push(`Multi-repair discount applied.`);
    parts.push(`Estimated total: ${formatPrice(estimate.totalMin, estimate.totalMax)}`);
  }
  parts.push("Can I bring it in?");
  return parts.join("\n");
}

// ---------------------------------------------------------------------------
// Selection <-> URL (no personal data, safe for query strings)
// ---------------------------------------------------------------------------

const SLUG = /^[a-z0-9-]{1,60}$/;

/** "screen-replacement:premium,battery-replacement" */
export function encodeSelections(selections: Selection[]): string {
  return selections.map((s) => (s.tierSlug ? `${s.issueSlug}:${s.tierSlug}` : s.issueSlug)).join(",");
}

export function decodeSelections(raw: string | null | undefined): Selection[] {
  if (!raw) return [];
  const out: Selection[] = [];
  for (const part of raw.split(",").slice(0, 10)) {
    const [issueSlug, tierSlug] = part.split(":");
    if (!issueSlug || !SLUG.test(issueSlug)) continue;
    if (tierSlug && !SLUG.test(tierSlug)) continue;
    out.push({ issueSlug, tierSlug: tierSlug || null });
  }
  return out;
}
