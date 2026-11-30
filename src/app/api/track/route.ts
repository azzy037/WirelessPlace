import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { jsonError, sameOrigin } from "@/lib/api";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { trackSchema, fieldErrors } from "@/lib/validation";
import { TICKET_STATUS_LABELS, TRACK_STEPS, formatTicketNumber, type TicketStatus } from "@/lib/constants";

const NOT_FOUND = "We couldn't find a repair with that ticket number and phone. Check your receipt or call us.";

/**
 * Ticket lookup. Rate limited per IP AND per ticket number, so the 4-digit
 * phone check can't be brute-forced. Returns no name or phone.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return jsonError(403, "Forbidden");
  const ip = clientIp(req.headers);
  const ipLimit = await rateLimit("track-ip", ip, 20, 15 * 60);
  if (!ipLimit.ok) return jsonError(429, "Too many lookups. Please wait a few minutes or call us.");

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, "Invalid request");
  }
  const parsed = trackSchema.safeParse(body);
  if (!parsed.success) return jsonError(422, "Please check the fields.", fieldErrors(parsed.error));
  const { ticket: num, last4 } = parsed.data;

  const ticketLimit = await rateLimit("track-ticket", num, 10, 60 * 60);
  if (!ticketLimit.ok) return jsonError(429, "Too many lookups for this ticket. Please call us.");

  const t = await db.ticket.findUnique({ where: { number: Number(num) } });
  const match = !!t && timingSafeEqual(Buffer.from(t.phoneLast4.padEnd(4)), Buffer.from(last4.padEnd(4)));
  if (!t || !match) return jsonError(404, NOT_FOUND);

  const status = t.status as TicketStatus;
  return NextResponse.json(
    {
      ok: true,
      ticket: {
        number: formatTicketNumber(t.number),
        device: t.deviceLabel,
        repair: t.issueSummary,
        status,
        statusLabel: TICKET_STATUS_LABELS[status],
        steps: TRACK_STEPS.map((s) => ({ key: s, label: TICKET_STATUS_LABELS[s] })),
        note: t.publicNote,
        quotedCents: t.quotedCents,
        updatedAt: t.updatedAt.toISOString(),
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
