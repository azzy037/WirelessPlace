import Link from "next/link";
import { db } from "@/lib/db";
import { store } from "@/config/store";
import { getSettings } from "@/lib/settings";
import { zonedParts, zonedTimeToUtc, addDays } from "@/lib/tz";
import { formatLocalDateTime } from "@/lib/notify/messages";
import { TICKET_STATUS_LABELS, formatTicketNumber, type TicketStatus } from "@/lib/constants";
import { smsEnabled } from "@/lib/notify/sms";

export default async function Dashboard() {
  const today = zonedParts(new Date(), store.timezone).dateStr;
  const start = zonedTimeToUtc(today, 0, store.timezone);
  const end = zonedTimeToUtc(addDays(today, 1), 0, store.timezone);
  const [settings, placeholderPrices, placeholderProducts, testimonials, bookingsToday, openTickets, pendingRes, newMessages] = await Promise.all([
    getSettings(),
    db.repairPrice.count({ where: { isPlaceholder: true } }),
    db.product.count({ where: { isPlaceholder: true, active: true } }),
    db.testimonial.count({ where: { active: true } }),
    db.booking.findMany({ where: { startsAt: { gte: start, lt: end }, status: { not: "cancelled" } }, orderBy: { startsAt: "asc" } }),
    db.ticket.findMany({ where: { status: { not: "picked_up" } }, orderBy: { updatedAt: "desc" }, take: 10 }),
    db.reservation.count({ where: { status: { in: ["pending", "ready"] } } }),
    db.contactRequest.count({ where: { handled: false } }),
  ]);

  const checklist = [
    { done: placeholderPrices === 0, text: `${placeholderPrices} repair prices are still PLACEHOLDER sample data`, href: "/admin/pricing/import", cta: "Import real prices" },
    { done: placeholderProducts === 0, text: `${placeholderProducts} products are placeholder samples`, href: "/admin/products", cta: "Edit products" },
    { done: !settings.findUsNoteIsPlaceholder, text: `"How to find us" note is placeholder text`, href: "/admin/settings#content", cta: "Write directions" },
    { done: testimonials > 0, text: "No customer quotes yet (only the Google rating link shows)", href: "/admin/reviews", cta: "Add real quotes" },
    { done: !store.brand.logoIsPlaceholder, text: "Logo is a placeholder (swap in src/config/store.ts)", href: null, cta: null },
    { done: !!process.env.RESEND_API_KEY, text: "Email isn't set up, so confirmation emails won't send (RESEND_API_KEY)", href: null, cta: null },
    { done: !!settings.ownerNotifyEmail, text: "No owner email for new booking alerts", href: "/admin/settings", cta: "Add email" },
    { done: !store.url.includes("localhost"), text: "NEXT_PUBLIC_SITE_URL still points to localhost", href: null, cta: null },
  ];
  const todo = checklist.filter((c) => !c.done);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>

      {todo.length > 0 && (
        <section className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-5" aria-labelledby="launch">
          <h2 id="launch" className="text-lg font-bold text-amber-950">Before launch: {todo.length} item{todo.length === 1 ? "" : "s"} still placeholder</h2>
          <ul className="mt-3 space-y-2">
            {todo.map((c) => (
              <li key={c.text} className="flex flex-wrap items-center gap-3 text-amber-950">
                <span aria-hidden>⚠️</span>
                <span className="flex-1">{c.text}</span>
                {c.href && <Link href={c.href} className="font-semibold underline">{c.cta}</Link>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Drop-offs today", bookingsToday.length, "/admin/bookings"],
          ["Open tickets", openTickets.length, "/admin/tickets"],
          ["Reservations to pull", pendingRes, "/admin/reservations"],
          ["New messages", newMessages, "/admin/messages"],
        ].map(([label, n, href]) => (
          <Link key={label as string} href={href as string} className="card p-4 hover:border-accent">
            <p className="text-sm text-slate-600">{label}</p>
            <p className="text-3xl font-bold text-slate-900">{n}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="font-semibold text-slate-900">Today&apos;s drop-offs</h2>
          {bookingsToday.length === 0 ? <p className="mt-2 text-slate-600">None booked. Walk-ins only.</p> : (
            <ul className="mt-2 divide-y divide-slate-100">
              {bookingsToday.map((b) => (
                <li key={b.id} className="flex justify-between gap-3 py-2 text-sm">
                  <span>{formatLocalDateTime(b.startsAt).split(" at ")[1]} · {b.name}</span>
                  <span className="text-slate-600">{b.deviceLabel}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Open tickets</h2>
            <Link href="/admin/tickets/new" className="btn-primary btn-sm">New ticket</Link>
          </div>
          {openTickets.length === 0 ? <p className="mt-2 text-slate-600">No open tickets.</p> : (
            <ul className="mt-2 divide-y divide-slate-100">
              {openTickets.map((t) => (
                <li key={t.id} className="py-2 text-sm">
                  <Link href={`/admin/tickets/${t.id}`} className="flex justify-between gap-3 hover:underline">
                    <span>{formatTicketNumber(t.number)} · {t.deviceLabel}</span>
                    <span className="text-slate-600">{TICKET_STATUS_LABELS[t.status as TicketStatus]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <p className="text-sm text-slate-600">Texting customers: {smsEnabled() ? "on (Twilio)" : "off. Set SMS_PROVIDER=twilio to enable."}</p>
    </div>
  );
}
