import { NextResponse } from "next/server";
import { getSlotConfig, slotsForDate } from "@/lib/booking";
import { bookableDates } from "@/lib/slots";
import { isDateStr } from "@/lib/tz";

export const dynamic = "force-dynamic";

/** GET /api/slots -> bookable dates. GET /api/slots?date=YYYY-MM-DD -> slots with remaining capacity. */
export async function GET(req: Request) {
  const date = new URL(req.url).searchParams.get("date");
  const headers = { "Cache-Control": "no-store" };
  if (!date) {
    const cfg = await getSlotConfig();
    return NextResponse.json({ dates: bookableDates(cfg, new Date()) }, { headers });
  }
  if (!isDateStr(date)) return NextResponse.json({ error: "Bad date" }, { status: 400 });
  return NextResponse.json({ date, slots: await slotsForDate(date) }, { headers });
}
