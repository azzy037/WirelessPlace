/**
 * Drop-off slot generation from store hours, holidays and timezone.
 * Pure: the caller supplies "now" and how many bookings each slot already has.
 */
import { scheduleForDate, formatTime, type HolidayInput, type HoursRuleInput } from "./hours";
import { addDays, zonedParts, zonedTimeToUtc } from "./tz";

export type SlotConfig = {
  rules: HoursRuleInput[];
  holidays: HolidayInput[];
  tz: string;
  slotMinutes: number;
  capacity: number;
  /** Minimum minutes between now and a bookable slot. */
  leadMinutes: number;
  daysAhead: number;
};

export type Slot = { startsAt: string; minutes: number; label: string; remaining: number };

/** All slot start times (minutes) for a date, ignoring "now" and capacity. */
export function slotStartsForDate(dateStr: string, cfg: Pick<SlotConfig, "rules" | "holidays" | "slotMinutes">): number[] {
  const s = scheduleForDate(dateStr, cfg.rules, cfg.holidays);
  if (!s || cfg.slotMinutes <= 0) return [];
  const out: number[] = [];
  // Last drop-off slot starts one slot-length before closing.
  for (let m = s.open; m + cfg.slotMinutes <= s.close; m += cfg.slotMinutes) out.push(m);
  return out;
}

export function generateSlots(
  dateStr: string,
  cfg: SlotConfig,
  now: Date,
  bookedCounts: Record<string, number> = {},
): Slot[] {
  const earliest = now.getTime() + cfg.leadMinutes * 60_000;
  return slotStartsForDate(dateStr, cfg)
    .map((m) => {
      const startsAt = zonedTimeToUtc(dateStr, m, cfg.tz);
      const iso = startsAt.toISOString();
      return { startsAt: iso, minutes: m, label: formatTime(m), remaining: Math.max(0, cfg.capacity - (bookedCounts[iso] ?? 0)), t: startsAt.getTime() };
    })
    .filter((s) => s.t >= earliest)
    .map(({ t: _t, ...s }) => s);
}

/** Open dates from today through daysAhead that still have at least one future slot. */
export function bookableDates(cfg: SlotConfig, now: Date): string[] {
  const today = zonedParts(now, cfg.tz).dateStr;
  const out: string[] = [];
  for (let i = 0; i < cfg.daysAhead; i++) {
    const d = addDays(today, i);
    if (generateSlots(d, cfg, now).length > 0) out.push(d);
  }
  return out;
}

/** Server-side check that a requested start time is a real, future, in-range slot. */
export function isValidSlot(startsAt: Date, cfg: SlotConfig, now: Date): boolean {
  const { dateStr } = zonedParts(startsAt, cfg.tz);
  if (!bookableDates(cfg, now).includes(dateStr)) return false;
  return generateSlots(dateStr, cfg, now).some((s) => s.startsAt === startsAt.toISOString());
}
