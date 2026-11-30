import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { fullAddress, store, telHref } from "@/config/store";
import { formatLocalDateTime } from "@/lib/notify/messages";
import { formatMoney, formatPrice } from "@/lib/pricing";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Booking confirmed", robots: { index: false } };

export default async function ConfirmedPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  const booking = code && /^[A-Z0-9]{8}$/.test(code) ? await db.booking.findUnique({ where: { code } }) : null;

  return (
    <div className="container-page max-w-2xl py-10">
      <h1 className="h1">You&apos;re booked</h1>
      {booking ? (
        <div className="card mt-6 p-5">
          <p className="text-slate-700">Thanks, {booking.name.split(" ")[0]}. See you then.</p>
          <dl className="mt-4 space-y-2 text-slate-900">
            <div><dt className="inline font-semibold">When: </dt><dd className="inline">{formatLocalDateTime(booking.startsAt)}</dd></div>
            <div><dt className="inline font-semibold">Device: </dt><dd className="inline">{booking.deviceLabel}</dd></div>
            <div><dt className="inline font-semibold">Repair: </dt><dd className="inline">{booking.issueSummary}</dd></div>
            {booking.estimateMin != null && booking.estimateMax != null && (
              <div><dt className="inline font-semibold">Estimate: </dt><dd className="inline">{booking.estimateMin === booking.estimateMax ? formatMoney(booking.estimateMin) : formatPrice(booking.estimateMin, booking.estimateMax)}</dd></div>
            )}
            <div><dt className="inline font-semibold">Confirmation code: </dt><dd className="inline font-mono">{booking.code}</dd></div>
          </dl>
          {booking.email && <p className="mt-3 text-sm text-slate-600">We sent a confirmation to your email.</p>}
        </div>
      ) : (
        <p className="mt-4 text-slate-700">Your booking was received.</p>
      )}

      <section className="mt-6 space-y-2 text-slate-800">
        <h2 className="text-xl font-semibold text-slate-900">Before you come in</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Back up your phone if you can.</li>
          <li>Bring your passcode so we can test the repair.</li>
          <li>We&apos;re <strong>inside Jusgo Supermarket, Suite 202</strong>, {fullAddress}.</li>
          <li>Running late or need to change it? Call or text <a href={telHref()} className="link">{store.phone.display}</a>.</li>
        </ul>
        <p className="text-sm text-slate-600">Estimate only. Final price confirmed after a free diagnostic.</p>
        <div className="flex flex-wrap gap-2 pt-2">
          <a href={store.google.directionsUrl} className="btn-primary" target="_blank" rel="noopener noreferrer">Get directions</a>
          <Link href="/shop" className="btn-secondary">Browse accessories</Link>
        </div>
      </section>
    </div>
  );
}
