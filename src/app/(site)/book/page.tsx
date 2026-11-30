import type { Metadata } from "next";
import Link from "next/link";
import { BookingForm } from "@/components/forms/BookingForm";
import { getSlotConfig, serverEstimate } from "@/lib/booking";
import { bookableDates } from "@/lib/slots";
import { formatPrice, readyLabel, formatWarranty } from "@/lib/pricing";
import { telHref, store } from "@/config/store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Book a Drop-off",
  description: "Pick a drop-off time for your phone or iPad repair at Wireless Place in Plano. Walk-ins always welcome.",
  alternates: { canonical: "/book" },
};

export default async function BookPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const modelSlug = typeof sp.model === "string" && /^[a-z0-9-]{1,80}$/.test(sp.model) ? sp.model : undefined;
  const issues = typeof sp.issues === "string" ? sp.issues.slice(0, 400) : "";
  const [cfg, est] = await Promise.all([getSlotConfig(), serverEstimate(modelSlug, issues)]);
  const dates = bookableDates(cfg, new Date());
  const e = est?.estimate;

  return (
    <div className="container-page max-w-3xl py-8">
      <h1 className="h1">Book a drop-off</h1>
      <p className="mt-2 rounded-xl bg-green-50 p-3 text-green-900 ring-1 ring-green-200">
        <strong>Walk-ins are always welcome.</strong> Booking just holds a spot so we&apos;re ready for you.
      </p>

      {est && e && e.lines.length > 0 ? (
        <section aria-label="Your repair" className="card mt-6 p-5">
          <p className="text-sm font-medium text-slate-600">Your repair</p>
          <p className="mt-1 text-lg font-semibold text-slate-900">{est.model.name}</p>
          <ul className="mt-2 space-y-1 text-slate-800">
            {e.lines.map((l) => (
              <li key={l.issueSlug} className="flex justify-between gap-3">
                <span>
                  {l.issueName}
                  {l.kind === "priced" && !l.singleTier && <span className="text-slate-600"> · {l.tierName}</span>}
                </span>
                <span className="font-semibold">{l.kind === "priced" ? formatPrice(l.min, l.max) : l.kind === "diagnostic" ? "Free diagnostic" : "Not offered"}</span>
              </li>
            ))}
          </ul>
          {e.status === "ok" && (
            <p className="mt-3 border-t border-slate-200 pt-3 text-slate-900">
              Estimate <strong className="text-xl">{formatPrice(e.totalMin, e.totalMax)}</strong> · {readyLabel(e.etaMinutes)}
              {e.warrantyDays ? ` · ${formatWarranty(e.warrantyDays)}` : ""}
            </p>
          )}
          {e.includesFreeGlass && <p className="mt-1 text-sm font-medium text-slate-800">Free tempered glass included</p>}
          <p className="mt-2 text-sm text-slate-600">Estimate only. Final price confirmed after a free diagnostic.</p>
          <Link href={`/estimate?model=${est.model.slug}&issues=${encodeURIComponent(issues)}`} className="link mt-2 inline-flex min-h-11 items-center">
            Change repair
          </Link>
        </section>
      ) : (
        <p className="mt-6 text-slate-700">
          Not sure what it&apos;ll cost? <Link href="/estimate" className="link">Get an instant estimate</Link> first, or just book and we&apos;ll diagnose it for free.
        </p>
      )}

      <div className="mt-8">
        <BookingForm dates={dates} modelSlug={est ? est.model.slug : undefined} issues={est ? issues : undefined} needsDevice={!est} />
      </div>

      <p className="mt-8 text-slate-700">
        Prefer to talk? Call <a href={telHref()} className="link">{store.phone.display}</a>.
      </p>
    </div>
  );
}
