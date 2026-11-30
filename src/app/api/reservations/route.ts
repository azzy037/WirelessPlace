import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { handlePublicPost, jsonError, randomCode } from "@/lib/api";
import { reservationSchema } from "@/lib/validation";
import { getSlotConfig } from "@/lib/booking";
import { generateSlots } from "@/lib/slots";
import { zonedParts } from "@/lib/tz";
import { getSettings } from "@/lib/settings";
import { sendEmail } from "@/lib/notify/email";
import { formatLocalDateTime } from "@/lib/notify/messages";
import { formatMoney } from "@/lib/pricing";
import { fullAddress, store } from "@/config/store";

class StockError extends Error {}

export async function POST(req: Request) {
  const r = await handlePublicPost(req, { bucket: "reserve", limit: 5, windowSeconds: 3600, schema: reservationSchema });
  if ("response" in r) return r.response;
  const d = r.data;

  const pickupAt = new Date(d.pickupAt);
  const cfg = await getSlotConfig();
  const validPickup = generateSlots(zonedParts(pickupAt, cfg.tz).dateStr, { ...cfg, capacity: 1, leadMinutes: 30 }, new Date()).some(
    (s) => s.startsAt === pickupAt.toISOString(),
  );
  if (!validPickup || pickupAt.getTime() > Date.now() + cfg.daysAhead * 86400_000) {
    return jsonError(422, "Pick a pickup time during store hours.", { pickupAt: "Pick a pickup time" });
  }

  // Merge duplicate lines.
  const qtyById = new Map<number, number>();
  for (const it of d.items) qtyById.set(it.productId, Math.min(10, (qtyById.get(it.productId) ?? 0) + it.qty));

  const code = randomCode(8);
  let reservation;
  try {
    reservation = await db.$transaction(async (tx) => {
      const products = await tx.product.findMany({ where: { id: { in: [...qtyById.keys()] }, active: true } });
      const lines = [];
      for (const [productId, qty] of qtyById) {
        const p = products.find((x) => x.id === productId);
        if (!p) throw new StockError("An item in your cart is no longer available.");
        if (p.stock < qty) throw new StockError(p.stock > 0 ? `Only ${p.stock} of "${p.name}" left.` : `"${p.name}" just sold out.`);
        lines.push({ productId, qty, name: p.name, priceCents: p.priceCents });
      }
      for (const l of lines) {
        const res = await tx.product.updateMany({ where: { id: l.productId, stock: { gte: l.qty } }, data: { stock: { decrement: l.qty } } });
        if (res.count !== 1) throw new StockError("Stock changed while reserving. Please try again.");
      }
      return tx.reservation.create({
        data: {
          code,
          name: d.name,
          phone: d.phone,
          email: d.email ?? null,
          pickupAt,
          note: d.note,
          totalCents: lines.reduce((s, l) => s + l.priceCents * l.qty, 0),
          items: { create: lines },
        },
        include: { items: true },
      });
    });
  } catch (e) {
    if (e instanceof StockError) return jsonError(409, e.message);
    throw e;
  }

  revalidatePath("/shop/[slug]", "page");
  const settings = await getSettings();
  const itemsText = reservation.items.map((i) => `${i.qty} × ${i.name} (${formatMoney(i.priceCents)})`).join("\n");
  const when = formatLocalDateTime(pickupAt);
  await Promise.all([
    d.email
      ? sendEmail({
          to: d.email,
          subject: `Reserved for pickup ${when} (${code})`,
          text: `Hi ${d.name.split(" ")[0]},\n\nWe're holding these for you:\n${itemsText}\n\nTotal: ${formatMoney(reservation.totalCents)} (pay at pickup)\nPickup: ${when}\nCode: ${code}\n\nInside Jusgo Supermarket, Suite 202\n${fullAddress}\n\nWe hold items for ${settings.reservationHoldHours} hours after your pickup time.\n\n${store.shortName} ${store.phone.display}`,
        })
      : Promise.resolve(false),
    settings.ownerNotifyEmail
      ? sendEmail({ to: settings.ownerNotifyEmail, subject: `New reservation ${code}: pickup ${when}`, text: `${itemsText}\n\nTotal ${formatMoney(reservation.totalCents)}\n\n${store.url}/admin/reservations` })
      : Promise.resolve(false),
  ]);

  return NextResponse.json({ ok: true, code });
}
