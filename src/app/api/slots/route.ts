import { NextResponse } from "next/server";
import { getSlotConfig, slotsForDate } from "@/lib/booking";
import { bookableDates, generateSlots } from "@/lib/slots";
import { isDateStr } from "@/lib/tz";

export const dynamic = "force-dynamic";

/** GET /api/slots -> bookable dates. GET /api/slots?date=YYYY-MM-DD -> slots with remaining capacity. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const date = url.searchParams.get("date");
  // kind=pickup: accessory pickup times (store hours only, no drop-off capacity, 30 min lead).
  const pickup = url.searchParams.get("kind") === "pickup";
  const headers = { "Cache-Control": "no-store" };
  if (!date) {
    const cfg = await getSlotConfig();
    return NextResponse.json({ dates: bookableDates(cfg, new Date()) }, { headers });
  }
  if (!isDateStr(date)) return NextResponse.json({ error: "Bad date" }, { status: 400 });
  if (pickup) {
    const cfg = await getSlotConfig();
    const slots = generateSlots(date, { ...cfg, capacity: 1, leadMinutes: 30 }, new Date());
    return NextResponse.json({ date, slots }, { headers });
  }
  return NextResponse.json({ date, slots: await slotsForDate(date) }, { headers });
}
