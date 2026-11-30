/**
 * Store hours: schedule per date (weekly rules + holiday overrides) and the
 * "Open now / Closed, opens at X" status. Pure, runs on server and client.
 */
import { addDays, weekdayOf, zonedParts } from "./tz";

export type HoursRuleInput = { dayOfWeek: number; closed: boolean; openMinutes: number; closeMinutes: number };
export type HolidayInput = { date: string; label: string; closed: boolean; openMinutes: number | null; closeMinutes: number | null };
export type DaySchedule = { open: number; close: number; holiday?: string } | null;

export function scheduleForDate(dateStr: string, rules: HoursRuleInput[], holidays: HolidayInput[]): DaySchedule {
  const rule = rules.find((r) => r.dayOfWeek === weekdayOf(dateStr));
  const holiday = holidays.find((h) => h.date === dateStr);
  if (holiday) {
    if (holiday.closed) return null;
    const open = holiday.openMinutes ?? rule?.openMinutes;
    const close = holiday.closeMinutes ?? rule?.closeMinutes;
    if (open == null || close == null || close <= open) return null;
    return { open, close, holiday: holiday.label || "Special hours" };
  }
  if (!rule || rule.closed || rule.closeMinutes <= rule.openMinutes) return null;
  return { open: rule.openMinutes, close: rule.closeMinutes };
}

export type OpenStatus =
  | { isOpen: true; closesAt: number; closingSoon: boolean; holiday?: string }
  | { isOpen: false; next: { dateStr: string; minutes: number; daysAway: number } | null; closedReason?: string };

export function getOpenStatus(now: Date, rules: HoursRuleInput[], holidays: HolidayInput[], tz: string): OpenStatus {
  const { dateStr, minutes } = zonedParts(now, tz);
  const today = scheduleForDate(dateStr, rules, holidays);
  if (today && minutes >= today.open && minutes < today.close) {
    return { isOpen: true, closesAt: today.close, closingSoon: today.close - minutes <= 60, holiday: today.holiday };
  }
  const todayHoliday = holidays.find((h) => h.date === dateStr && h.closed);
  if (today && minutes < today.open) {
    return { isOpen: false, next: { dateStr, minutes: today.open, daysAway: 0 } };
  }
  for (let i = 1; i <= 21; i++) {
    const d = addDays(dateStr, i);
    const s = scheduleForDate(d, rules, holidays);
    if (s) return { isOpen: false, next: { dateStr: d, minutes: s.open, daysAway: i }, closedReason: todayHoliday?.label || undefined };
  }
  return { isOpen: false, next: null };
}

/** 660 -> "11 AM", 1170 -> "7:30 PM", 720 -> "12 PM". */
export function formatTime(minutes: number): string {
  const h24 = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  const suffix = h24 < 12 ? "AM" : "PM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return m === 0 ? `${h12} ${suffix}` : `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

const DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function openStatusText(status: OpenStatus): string {
  if (status.isOpen) {
    return status.closingSoon ? `Open now · Closes soon at ${formatTime(status.closesAt)}` : `Open now · Until ${formatTime(status.closesAt)}`;
  }
  if (!status.next) return "Closed";
  const { daysAway, dateStr, minutes } = status.next;
  const when = daysAway === 0 ? "today" : daysAway === 1 ? "tomorrow" : DAY[weekdayOf(dateStr)];
  return `Closed · Opens ${when} at ${formatTime(minutes)}`;
}

/** Weekly hours grouped for display, Monday first: "Mon–Fri 11 AM – 7 PM". */
export function weeklyHoursRows(rules: HoursRuleInput[]): { days: string; hours: string }[] {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const short = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const text = (d: number) => {
    const r = rules.find((x) => x.dayOfWeek === d);
    return !r || r.closed ? "Closed" : `${formatTime(r.openMinutes)} – ${formatTime(r.closeMinutes)}`;
  };
  const rows: { days: string; hours: string }[] = [];
  let start = order[0];
  let prev = order[0];
  for (let i = 1; i <= order.length; i++) {
    const d = order[i];
    if (i < order.length && text(d) === text(prev)) {
      prev = d;
      continue;
    }
    rows.push({ days: start === prev ? short[start] : `${short[start]}–${short[prev]}`, hours: text(prev) });
    start = d;
    prev = d;
  }
  return rows;
}

/** schema.org OpeningHoursSpecification entries. */
export function openingHoursSpecification(rules: HoursRuleInput[]) {
  const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  return rules
    .filter((r) => !r.closed)
    .map((r) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: `https://schema.org/${DAY[r.dayOfWeek]}`,
      opens: hhmm(r.openMinutes),
      closes: hhmm(r.closeMinutes),
    }));
}
