"use server";

import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { bool, fail, int, money, ok, revalidateSite, str, type ActionState } from "@/lib/admin-helpers";
import { isDateStr } from "@/lib/tz";
import { z } from "zod";

function hhmmToMinutes(s: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

export async function saveBusinessSettings(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin("owner");
  const errors: Record<string, string> = {};
  const fee = money(fd, "diagnosticFee");
  const discountType = str(fd, "multiRepairDiscountType", 10);
  const discountRaw = str(fd, "multiRepairDiscountValue", 10);
  const shopWhile = int(fd, "shopWhileRepairMaxMinutes");
  const slotMinutes = int(fd, "slotMinutes");
  const slotCapacity = int(fd, "slotCapacity");
  const lead = int(fd, "bookingLeadMinutes");
  const days = int(fd, "bookingDaysAhead");
  const hold = int(fd, "reservationHoldHours");
  const ownerEmail = str(fd, "ownerNotifyEmail", 120);
  const areas = str(fd, "nearbyAreas", 400).split(",").map((s) => s.trim()).filter(Boolean).slice(0, 15);

  if (fee == null || Number.isNaN(fee)) errors.diagnosticFee = "Enter 0 for free";
  if (!["none", "flat", "percent"].includes(discountType)) errors.multiRepairDiscountType = "Pick one";
  let discountValue = 0;
  if (discountType === "flat") {
    const c = money(fd, "multiRepairDiscountValue");
    if (c == null || Number.isNaN(c)) errors.multiRepairDiscountValue = "Dollar amount";
    else discountValue = c;
  } else if (discountType === "percent") {
    if (!/^\d{1,2}$/.test(discountRaw)) errors.multiRepairDiscountValue = "Whole percent, 1–99";
    else discountValue = Number(discountRaw);
  }
  const range = (v: number | null, lo: number, hi: number, key: string) => {
    if (v == null || Number.isNaN(v) || v < lo || v > hi) errors[key] = `${lo}–${hi}`;
  };
  range(shopWhile, 0, 1440, "shopWhileRepairMaxMinutes");
  range(slotMinutes, 10, 240, "slotMinutes");
  range(slotCapacity, 1, 50, "slotCapacity");
  range(lead, 0, 2880, "bookingLeadMinutes");
  range(days, 1, 90, "bookingDaysAhead");
  range(hold, 1, 720, "reservationHoldHours");
  if (ownerEmail && !z.email().safeParse(ownerEmail).success) errors.ownerNotifyEmail = "Invalid email";
  if (!areas.length) errors.nearbyAreas = "At least one area";
  if (Object.keys(errors).length) return fail("Please fix the highlighted fields", errors);

  await db.storeSettings.update({
    where: { id: 1 },
    data: {
      diagnosticFeeCents: fee!,
      multiRepairDiscountType: discountType,
      multiRepairDiscountValue: discountValue,
      freeGlassDefault: bool(fd, "freeGlassDefault"),
      shopWhileRepairMaxMinutes: shopWhile!,
      slotMinutes: slotMinutes!,
      slotCapacity: slotCapacity!,
      bookingLeadMinutes: lead!,
      bookingDaysAhead: days!,
      reservationHoldHours: hold!,
      ownerNotifyEmail: ownerEmail,
      nearbyAreas: JSON.stringify(areas),
    },
  });
  revalidateSite();
  return ok();
}

export async function saveContent(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const findUsNote = str(fd, "findUsNote", 1000);
  await db.storeSettings.update({
    where: { id: 1 },
    data: {
      announcementText: str(fd, "announcementText", 200),
      announcementActive: bool(fd, "announcementActive"),
      findUsNote,
      findUsNoteIsPlaceholder: false,
    },
  });
  revalidateSite();
  return ok();
}

export async function saveHours(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin("owner");
  const updates = [];
  for (let d = 0; d < 7; d++) {
    const closed = bool(fd, `closed_${d}`);
    const open = hhmmToMinutes(str(fd, `open_${d}`, 5));
    const close = hhmmToMinutes(str(fd, `close_${d}`, 5));
    if (!closed && (open == null || close == null || close <= open)) return fail(`Check the hours for day ${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d]}`);
    updates.push({ dayOfWeek: d, closed, openMinutes: open ?? 660, closeMinutes: close ?? 1140 });
  }
  await db.$transaction(updates.map((u) => db.hoursRule.upsert({ where: { dayOfWeek: u.dayOfWeek }, update: u, create: u })));
  revalidateSite();
  return ok("Hours saved");
}

export async function addHoliday(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const date = str(fd, "date", 10);
  if (!isDateStr(date)) return fail("Pick a date");
  const closed = str(fd, "mode", 10) !== "special";
  const open = hhmmToMinutes(str(fd, "open", 5));
  const close = hhmmToMinutes(str(fd, "close", 5));
  if (!closed && (open == null || close == null || close <= open)) return fail("Enter special opening and closing times");
  const data = { label: str(fd, "label", 60), closed, openMinutes: closed ? null : open, closeMinutes: closed ? null : close };
  await db.holidayOverride.upsert({ where: { date }, update: data, create: { date, ...data } });
  revalidateSite();
  return ok("Saved");
}

export async function deleteHoliday(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  if (id) await db.holidayOverride.delete({ where: { id } }).catch(() => null);
  revalidateSite();
}

export async function saveTestimonial(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = int(fd, "id");
  const author = str(fd, "author", 40).split(/\s+/)[0]; // first name only
  const text = str(fd, "text", 400);
  const date = str(fd, "date", 10);
  if (!author || !text) return fail("Name and quote are required");
  if (!isDateStr(date)) return fail("Pick the review date");
  if (!bool(fd, "confirmReal")) return fail("Confirm this is a real review copied from Google");
  const data = { author, text, date: new Date(`${date}T00:00:00Z`), active: bool(fd, "active"), sortOrder: int(fd, "sortOrder") || 0 };
  if (id) await db.testimonial.update({ where: { id }, data });
  else await db.testimonial.create({ data });
  revalidateSite();
  return ok("Saved");
}

export async function deleteTestimonial(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  if (id) await db.testimonial.delete({ where: { id } }).catch(() => null);
  revalidateSite();
}
