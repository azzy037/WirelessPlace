import { describe, expect, it } from "vitest";
import { addDays, isDateStr, weekdayOf, zonedParts, zonedTimeToUtc } from "@/lib/tz";
import { formatTime, getOpenStatus, openStatusText, scheduleForDate, weeklyHoursRows, type HolidayInput, type HoursRuleInput } from "@/lib/hours";
import { bookableDates, generateSlots, isValidSlot, slotStartsForDate, type SlotConfig } from "@/lib/slots";

const TZ = "America/Chicago";
const H = (h: number) => h * 60;

// The real Wireless Place hours.
const rules: HoursRuleInput[] = [
  { dayOfWeek: 0, closed: false, openMinutes: H(12), closeMinutes: H(17) },
  ...[1, 2, 3, 4, 5].map((d) => ({ dayOfWeek: d, closed: false, openMinutes: H(11), closeMinutes: H(19) })),
  { dayOfWeek: 6, closed: false, openMinutes: H(12), closeMinutes: H(19) },
];

const holidays: HolidayInput[] = [
  { date: "2026-12-25", label: "Christmas", closed: true, openMinutes: null, closeMinutes: null },
  { date: "2026-12-24", label: "Christmas Eve", closed: false, openMinutes: H(11), closeMinutes: H(15) },
];

const cfg: SlotConfig = { rules, holidays, tz: TZ, slotMinutes: 30, capacity: 2, leadMinutes: 60, daysAhead: 14 };

/** Build a UTC instant from Chicago wall time for readable tests. */
const chicago = (date: string, hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return zonedTimeToUtc(date, h * 60 + m, TZ);
};

describe("tz", () => {
  it("converts Chicago wall time to UTC in standard time (UTC-6)", () => {
    expect(zonedTimeToUtc("2026-11-30", H(11), TZ).toISOString()).toBe("2026-11-30T17:00:00.000Z");
  });
  it("converts in daylight time (UTC-5)", () => {
    expect(zonedTimeToUtc("2026-07-01", H(11), TZ).toISOString()).toBe("2026-07-01T16:00:00.000Z");
  });
  it("handles the spring-forward day (2026-03-08)", () => {
    expect(zonedTimeToUtc("2026-03-08", H(12), TZ).toISOString()).toBe("2026-03-08T17:00:00.000Z");
  });
  it("handles the fall-back day (2026-11-01)", () => {
    expect(zonedTimeToUtc("2026-11-01", H(12), TZ).toISOString()).toBe("2026-11-01T18:00:00.000Z");
  });
  it("reads local date even when UTC is already the next day", () => {
    // 2026-11-30 23:30 Chicago = 2026-12-01 05:30Z
    const p = zonedParts(new Date("2026-12-01T05:30:00Z"), TZ);
    expect(p.dateStr).toBe("2026-11-30");
    expect(p.minutes).toBe(23 * 60 + 30);
    expect(p.weekday).toBe(1); // Monday
  });
  it("date helpers", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(weekdayOf("2026-11-29")).toBe(0);
    expect(isDateStr("2026-02-30")).toBe(false);
    expect(isDateStr("2026-02-28")).toBe(true);
    expect(isDateStr("2026-2-28")).toBe(false);
  });
});

describe("hours", () => {
  it("uses the weekly rule", () => {
    expect(scheduleForDate("2026-11-29", rules, holidays)).toEqual({ open: H(12), close: H(17) }); // Sunday
    expect(scheduleForDate("2026-11-30", rules, holidays)).toEqual({ open: H(11), close: H(19) }); // Monday
  });
  it("holiday closure overrides the rule", () => {
    expect(scheduleForDate("2026-12-25", rules, holidays)).toBeNull();
  });
  it("holiday special hours override the rule", () => {
    expect(scheduleForDate("2026-12-24", rules, holidays)).toEqual({ open: H(11), close: H(15), holiday: "Christmas Eve" });
  });
  it("closed weekday rule", () => {
    const r = rules.map((x) => (x.dayOfWeek === 1 ? { ...x, closed: true } : x));
    expect(scheduleForDate("2026-11-30", r, [])).toBeNull();
  });

  it("open now", () => {
    const s = getOpenStatus(chicago("2026-11-30", "14:00"), rules, holidays, TZ);
    expect(openStatusText(s)).toBe("Open now · Until 7 PM");
  });
  it("closing soon in the last hour", () => {
    const s = getOpenStatus(chicago("2026-11-30", "18:15"), rules, holidays, TZ);
    expect(openStatusText(s)).toBe("Open now · Closes soon at 7 PM");
  });
  it("closed at exactly closing time", () => {
    const s = getOpenStatus(chicago("2026-11-30", "19:00"), rules, holidays, TZ);
    expect(openStatusText(s)).toBe("Closed · Opens tomorrow at 11 AM");
  });
  it("before opening says today", () => {
    const s = getOpenStatus(chicago("2026-11-29", "09:00"), rules, holidays, TZ);
    expect(openStatusText(s)).toBe("Closed · Opens today at 12 PM");
  });
  it("Saturday night opens Sunday at noon", () => {
    const s = getOpenStatus(chicago("2026-11-28", "20:00"), rules, holidays, TZ);
    expect(openStatusText(s)).toBe("Closed · Opens tomorrow at 12 PM");
  });
  it("skips holiday closures when finding the next opening", () => {
    // Christmas Eve after 3 PM -> Christmas closed -> opens Saturday Dec 26 at 12 PM
    const s = getOpenStatus(chicago("2026-12-24", "16:00"), rules, holidays, TZ);
    expect(openStatusText(s)).toBe("Closed · Opens Saturday at 12 PM");
  });
  it("is correct late at night when UTC has rolled over", () => {
    const s = getOpenStatus(new Date("2026-12-01T05:30:00Z"), rules, holidays, TZ); // Mon 11:30 PM Chicago
    expect(openStatusText(s)).toBe("Closed · Opens tomorrow at 11 AM");
  });
  it("formats times", () => {
    expect(formatTime(H(12))).toBe("12 PM");
    expect(formatTime(H(19) + 30)).toBe("7:30 PM");
    expect(formatTime(0)).toBe("12 AM");
  });
  it("groups weekly hours", () => {
    expect(weeklyHoursRows(rules)).toEqual([
      { days: "Mon–Fri", hours: "11 AM – 7 PM" },
      { days: "Sat", hours: "12 PM – 7 PM" },
      { days: "Sun", hours: "12 PM – 5 PM" },
    ]);
  });
});

describe("slots", () => {
  it("generates slots from open until one slot before close", () => {
    const starts = slotStartsForDate("2026-11-30", cfg); // Mon 11–7
    expect(starts[0]).toBe(H(11));
    expect(starts.at(-1)).toBe(H(18) + 30);
    expect(starts).toHaveLength(16);
  });
  it("respects shorter Sunday hours", () => {
    expect(slotStartsForDate("2026-11-29", cfg)).toHaveLength(10); // 12–5
  });
  it("respects slot length", () => {
    expect(slotStartsForDate("2026-11-30", { ...cfg, slotMinutes: 60 })).toHaveLength(8);
    expect(slotStartsForDate("2026-11-30", { ...cfg, slotMinutes: 45 }).at(-1)).toBe(H(17) + 45); // 17:45 + 45 = 18:30 ≤ 7 PM
  });
  it("no slots on holiday closures, shortened slots on special hours", () => {
    expect(slotStartsForDate("2026-12-25", cfg)).toEqual([]);
    expect(slotStartsForDate("2026-12-24", cfg).at(-1)).toBe(H(14) + 30);
  });
  it("returns UTC ISO start times in the store timezone", () => {
    const slots = generateSlots("2026-12-07", cfg, chicago("2026-11-30", "08:00"));
    expect(slots[0]).toEqual({ startsAt: "2026-12-07T17:00:00.000Z", minutes: H(11), label: "11 AM", remaining: 2 });
  });
  it("hides slots inside the lead time", () => {
    const slots = generateSlots("2026-11-30", cfg, chicago("2026-11-30", "13:10"));
    expect(slots[0].label).toBe("2:30 PM"); // 13:10 + 60 min lead = 14:10 → next slot 14:30
  });
  it("reports remaining capacity", () => {
    const iso = chicago("2026-12-07", "11:00").toISOString();
    const iso2 = chicago("2026-12-07", "11:30").toISOString();
    const slots = generateSlots("2026-12-07", cfg, chicago("2026-11-30", "08:00"), { [iso]: 2, [iso2]: 1 });
    expect(slots[0].remaining).toBe(0);
    expect(slots[1].remaining).toBe(1);
  });
  it("works across DST (slots on spring-forward Sunday are CDT)", () => {
    const slots = generateSlots("2026-03-08", cfg, new Date("2026-03-01T00:00:00Z"));
    expect(slots[0].startsAt).toBe("2026-03-08T17:00:00.000Z"); // 12 PM CDT
  });
  it("bookable dates skip closed days and today once it's past the last slot", () => {
    const dates = bookableDates(cfg, chicago("2026-12-24", "16:00"));
    expect(dates[0]).toBe("2026-12-26");
    expect(dates).not.toContain("2026-12-25");
    expect(dates).toHaveLength(12); // 14 days minus Dec 24 (over) and Dec 25 (closed)
  });
  it("validates requested slots", () => {
    const now = chicago("2026-11-30", "08:00");
    expect(isValidSlot(chicago("2026-12-01", "11:30"), cfg, now)).toBe(true);
    expect(isValidSlot(chicago("2026-12-01", "11:15"), cfg, now)).toBe(false); // off-grid
    expect(isValidSlot(chicago("2026-12-01", "19:00"), cfg, now)).toBe(false); // at close
    expect(isValidSlot(chicago("2026-11-30", "08:30"), cfg, now)).toBe(false); // before open
    expect(isValidSlot(chicago("2026-12-25", "12:00"), cfg, chicago("2026-12-20", "08:00"))).toBe(false); // holiday
    expect(isValidSlot(chicago("2027-01-30", "12:00"), cfg, now)).toBe(false); // beyond daysAhead
  });
});
