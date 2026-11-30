import "server-only";
import { store } from "@/config/store";
import { db } from "./db";
import { getHours, getSettings, pricingSettingsFrom } from "./settings";
import { generateSlots, type SlotConfig } from "./slots";
import { zonedTimeToUtc, addDays } from "./tz";
import { getModelBySlug, getModelPrices, getCatalog } from "./catalog";
import { computeEstimate, decodeSelections, formatPrice, type Estimate } from "./pricing";

export async function getSlotConfig(): Promise<SlotConfig> {
  const [settings, hours] = await Promise.all([getSettings(), getHours()]);
  return {
    rules: hours.rules,
    holidays: hours.holidays,
    tz: store.timezone,
    slotMinutes: settings.slotMinutes,
    capacity: settings.slotCapacity,
    leadMinutes: settings.bookingLeadMinutes,
    daysAhead: settings.bookingDaysAhead,
  };
}

const ACTIVE_BOOKING = { notIn: ["cancelled"] };

export async function bookedCountsForDate(dateStr: string, tz: string): Promise<Record<string, number>> {
  const start = zonedTimeToUtc(dateStr, 0, tz);
  const end = zonedTimeToUtc(addDays(dateStr, 1), 0, tz);
  const rows = await db.booking.groupBy({
    by: ["startsAt"],
    where: { startsAt: { gte: start, lt: end }, status: ACTIVE_BOOKING },
    _count: { _all: true },
  });
  return Object.fromEntries(rows.map((r) => [r.startsAt.toISOString(), r._count._all]));
}

export async function slotsForDate(dateStr: string, now = new Date()) {
  const cfg = await getSlotConfig();
  return generateSlots(dateStr, cfg, now, await bookedCountsForDate(dateStr, cfg.tz));
}

export async function countAtSlot(startsAt: Date) {
  return db.booking.count({ where: { startsAt, status: ACTIVE_BOOKING } });
}

/** Re-computes the estimate from the database. Never trusts client prices. */
export async function serverEstimate(modelSlug: string | undefined, issuesRaw: string) {
  if (!modelSlug) return null;
  const model = await getModelBySlug(modelSlug);
  if (!model) return null;
  const [rows, catalog, settings] = await Promise.all([getModelPrices(model.id), getCatalog(), getSettings()]);
  const estimate = computeEstimate({
    deviceTypeSlug: model.deviceType.slug,
    issues: catalog.issues,
    tiers: catalog.tiers,
    rows,
    selections: decodeSelections(issuesRaw),
    settings: pricingSettingsFrom(settings),
  });
  return { model, estimate };
}

export function estimateSummary(estimate: Estimate) {
  const issueSummary =
    estimate.lines
      .map((l) => (l.kind === "priced" && !l.singleTier ? `${l.issueName} (${l.tierName})` : l.kind === "diagnostic" ? `${l.issueName} (diagnostic)` : l.issueName))
      .join(", ") || "Not specified";
  const estimateText = estimate.status === "ok" ? formatPrice(estimate.totalMin, estimate.totalMax) + (estimate.needsDiagnostic ? " + diagnostic" : "") : estimate.status === "diagnostic_only" ? "Free diagnostic" : "";
  return { issueSummary, estimateText };
}
