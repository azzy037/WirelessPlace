import "server-only";
import { db } from "./db";
import { store } from "@/config/store";
import type { PricingSettings } from "./pricing";
import type { HolidayInput, HoursRuleInput } from "./hours";

export async function getSettings() {
  const s = await db.storeSettings.findUnique({ where: { id: 1 } });
  if (s) return s;
  // First run without seed: create defaults so the site never crashes.
  // Several build workers can get here at once, so a "row already exists"
  // error just means another worker won the race: read its row instead.
  try {
    return await db.storeSettings.create({
      data: { id: 1, nearbyAreas: JSON.stringify(store.defaultNearbyAreas) },
    });
  } catch (e) {
    const again = await db.storeSettings.findUnique({ where: { id: 1 } });
    if (again) return again;
    throw e;
  }
}

export type Settings = Awaited<ReturnType<typeof getSettings>>;

export function pricingSettingsFrom(s: Settings): PricingSettings {
  const t = s.multiRepairDiscountType;
  return {
    multiRepairDiscountType: t === "flat" || t === "percent" ? t : "none",
    multiRepairDiscountValue: s.multiRepairDiscountValue,
    diagnosticFeeCents: s.diagnosticFeeCents,
  };
}

export function nearbyAreasFrom(s: Settings): string[] {
  try {
    const v = JSON.parse(s.nearbyAreas);
    return Array.isArray(v) && v.length ? v.map(String) : [...store.defaultNearbyAreas];
  } catch {
    return [...store.defaultNearbyAreas];
  }
}

export async function getHours(): Promise<{ rules: HoursRuleInput[]; holidays: HolidayInput[] }> {
  const [rules, holidays] = await Promise.all([
    db.hoursRule.findMany({ orderBy: { dayOfWeek: "asc" } }),
    db.holidayOverride.findMany({ orderBy: { date: "asc" } }),
  ]);
  return {
    rules: rules.map((r) => ({ dayOfWeek: r.dayOfWeek, closed: r.closed, openMinutes: r.openMinutes, closeMinutes: r.closeMinutes })),
    holidays: holidays.map((h) => ({ date: h.date, label: h.label, closed: h.closed, openMinutes: h.openMinutes, closeMinutes: h.closeMinutes })),
  };
}
