import { db } from "@/lib/db";
import { RESERVATION_STATUSES, RESERVATION_STATUS_LABELS, type ReservationStatus } from "@/lib/constants";
import { formatLocalDateTime } from "@/lib/notify/messages";
import { formatPhone } from "@/lib/validation";
import { formatMoney } from "@/lib/pricing";
import { expireStaleReservations } from "@/lib/shop";
import { getSettings } from "@/lib/settings";
import { setReservationStatus } from "../../actions/orders";
import { hoursFromNow } from "@/lib/admin-helpers";

export const metadata = { title: "Reservations" };

function loadReservations() {
  return db.reservation.findMany({ orderBy: [{ pickupAt: "asc" }], include: { items: true }, take: 200, where: { createdAt: { gte: hoursFromNow(-30 * 24) } } });
}

function Row({ r }: { r: Awaited<ReturnType<typeof loadReservations>>[number] }) {
  return (
    <li className="card p-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{formatLocalDateTime(r.pickupAt)} · {r.name} · <a href={`tel:+1${r.phone}`} className="text-accent">{formatPhone(r.phone)}</a></p>
          <ul className="text-sm text-slate-700">{r.items.map((i) => <li key={i.id}>{i.qty} × {i.name} ({formatMoney(i.priceCents)})</li>)}</ul>
          <p className="text-sm font-medium">Total {formatMoney(r.totalCents)} · code {r.code}</p>
          {r.note && <p className="text-sm text-slate-600">“{r.note}”</p>}
        </div>
        <form action={setReservationStatus} className="flex items-center gap-1">
          <input type="hidden" name="id" value={r.id} />
          <label className="sr-only" htmlFor={`rs-${r.id}`}>Status</label>
          <select id={`rs-${r.id}`} name="status" defaultValue={r.status} className="input min-h-10 w-36 py-1 text-sm" disabled={r.status === "cancelled" || r.status === "expired"}>
            {RESERVATION_STATUSES.map((s) => <option key={s} value={s}>{RESERVATION_STATUS_LABELS[s as ReservationStatus]}</option>)}
          </select>
          {!(r.status === "cancelled" || r.status === "expired") && <button className="btn-secondary btn-sm">Update</button>}
        </form>
      </div>
    </li>
  );
}

export default async function ReservationsAdmin() {
  const settings = await getSettings();
  const expired = await expireStaleReservations(settings.reservationHoldHours);
  const list = await loadReservations();
  const open = list.filter((r) => r.status === "pending" || r.status === "ready");
  const closed = list.filter((r) => !(r.status === "pending" || r.status === "ready")).reverse();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">Reservations</h1>
      <p className="text-sm text-slate-600">Cancelling or expiring a reservation puts the items back in stock. Unclaimed reservations expire {settings.reservationHoldHours} h after pickup time.{expired ? ` ${expired} just expired.` : ""}</p>
      <h2 className="font-semibold">To pull / waiting for pickup ({open.length})</h2>
      <ul className="space-y-3">{open.map((r) => <Row key={r.id} r={r} />)}</ul>
      {closed.length > 0 && <><h2 className="pt-4 font-semibold">Recent closed</h2><ul className="space-y-3 opacity-80">{closed.map((r) => <Row key={r.id} r={r} />)}</ul></>}
    </div>
  );
}
