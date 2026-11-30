import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { formatLocalDateTime } from "@/lib/notify/messages";
import { formatMoney } from "@/lib/pricing";
import { getSettings } from "@/lib/settings";
import { fullAddress, store } from "@/config/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Reserved", robots: { index: false } };

export default async function ReservedPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  const [r, settings] = await Promise.all([
    code && /^[A-Z0-9]{8}$/.test(code) ? db.reservation.findUnique({ where: { code }, include: { items: true } }) : null,
    getSettings(),
  ]);
  return (
    <div className="container-page max-w-2xl py-10">
      <h1 className="h1">Reserved for pickup</h1>
      {r ? (
        <div className="card mt-6 p-5">
          <p className="text-slate-700">Thanks, {r.name.split(" ")[0]}. We&apos;ll set these aside.</p>
          <ul className="mt-3 space-y-1">
            {r.items.map((i) => (
              <li key={i.id} className="flex justify-between"><span>{i.qty} × {i.name}</span><span>{formatMoney(i.priceCents * i.qty)}</span></li>
            ))}
          </ul>
          <p className="mt-3 border-t border-slate-200 pt-3 font-semibold">Total {formatMoney(r.totalCents)} · pay at pickup</p>
          <p className="mt-2">Pickup: <strong>{formatLocalDateTime(r.pickupAt)}</strong></p>
          <p>Code: <span className="font-mono">{r.code}</span></p>
        </div>
      ) : (
        <p className="mt-4 text-slate-700">Your reservation was received.</p>
      )}
      <p className="mt-6 text-slate-700">
        Pick up inside Jusgo Supermarket, Suite 202, {fullAddress}. We hold items for {settings.reservationHoldHours} hours after your pickup time.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <a href={store.google.directionsUrl} className="btn-primary" target="_blank" rel="noopener noreferrer">Get directions</a>
        <Link href="/shop" className="btn-secondary">Keep shopping</Link>
      </div>
    </div>
  );
}
