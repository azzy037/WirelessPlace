import Link from "next/link";
import { db } from "@/lib/db";
import { BOOKING_STATUSES, BOOKING_STATUS_LABELS, type BookingStatus } from "@/lib/constants";
import { formatLocalDateTime } from "@/lib/notify/messages";
import { formatPhone } from "@/lib/validation";
import { formatPrice } from "@/lib/pricing";
import { setBookingStatus } from "../../actions/orders";
import { hoursFromNow } from "@/lib/admin-helpers";
import { TicketFromBooking } from "@/components/admin/TicketFromBooking";

export const metadata = { title: "Bookings" };

export default async function BookingsAdmin({ searchParams }: { searchParams: Promise<{ past?: string }> }) {
  const past = (await searchParams).past === "1";
  const now = hoursFromNow(-2);
  const bookings = await db.booking.findMany({
    where: past ? { startsAt: { lt: now } } : { startsAt: { gte: now } },
    orderBy: { startsAt: past ? "desc" : "asc" },
    take: 200,
    include: { ticket: { select: { id: true, number: true } } },
  });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Bookings</h1>
        <nav className="ml-auto flex gap-2 text-sm">
          <Link href="/admin/bookings" className={`btn-sm btn ${!past ? "bg-slate-900 text-white" : "btn-secondary"}`}>Upcoming</Link>
          <Link href="/admin/bookings?past=1" className={`btn-sm btn ${past ? "bg-slate-900 text-white" : "btn-secondary"}`}>Past</Link>
        </nav>
      </div>
      {bookings.length === 0 && <p className="text-slate-600">No bookings.</p>}
      <ul className="space-y-3">
        {bookings.map((b) => (
          <li key={b.id} className={`card p-4 ${b.status === "cancelled" ? "opacity-60" : ""}`}>
            <div className="flex flex-wrap items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-900">{formatLocalDateTime(b.startsAt)}</p>
                <p className="text-slate-800">{b.name} · <a href={`tel:+1${b.phone}`} className="text-accent hover:underline">{formatPhone(b.phone)}</a>{b.email && <> · {b.email}</>}</p>
                <p className="text-sm text-slate-700">{b.deviceLabel}: {b.issueSummary}{b.estimateMin != null && b.estimateMax != null && <> · est. {formatPrice(b.estimateMin, b.estimateMax)}</>}</p>
                {b.notes && <p className="mt-1 text-sm text-slate-600">“{b.notes}”</p>}
                <p className="text-xs text-slate-500">Code {b.code}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <form action={setBookingStatus} className="flex items-center gap-1">
                  <input type="hidden" name="id" value={b.id} />
                  <label className="sr-only" htmlFor={`bs-${b.id}`}>Status</label>
                  <select id={`bs-${b.id}`} name="status" defaultValue={b.status} className="input min-h-10 w-36 py-1 text-sm">
                    {BOOKING_STATUSES.map((s) => <option key={s} value={s}>{BOOKING_STATUS_LABELS[s as BookingStatus]}</option>)}
                  </select>
                  <button className="btn-secondary btn-sm">Update</button>
                </form>
                {b.ticket ? (
                  <Link href={`/admin/tickets/${b.ticket.id}`} className="btn-ghost btn-sm">WP-{b.ticket.number}</Link>
                ) : b.status !== "cancelled" ? (
                  <TicketFromBooking bookingId={b.id} />
                ) : null}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
