import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { formatMoney, formatWarranty } from "@/lib/pricing";
import { store, telHref } from "@/config/store";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Warranty & Policies",
  description: "Wireless Place repair warranty, diagnostic, data privacy and pricing policies.",
  alternates: { canonical: "/policies" },
};

export default async function PoliciesPage() {
  const [settings, tiers] = await Promise.all([getSettings(), db.repairTier.findMany({ orderBy: { sortOrder: "asc" } })]);
  const fee = settings.diagnosticFeeCents;
  return (
    <div className="container-page max-w-3xl py-8">
      <h1 className="h1">Warranty &amp; policies</h1>
      <p className="mt-2 text-slate-600">Questions? Call <a href={telHref()} className="link">{store.phone.display}</a>.</p>

      <div className="mt-8 space-y-10 text-slate-800 [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-slate-900 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
        <section>
          <h2 id="warranty">Warranty</h2>
          <p>Every repair comes with a warranty on the part we installed and our labor. The length depends on the part quality you choose:</p>
          <ul>
            {tiers.map((t) => (
              <li key={t.slug}>
                <strong>{t.name}</strong>: typically {formatWarranty(t.defaultWarrantyDays)}. {t.description}
              </li>
            ))}
          </ul>
          <p>Your exact warranty is shown on your estimate and receipt. The warranty covers defects in the part and our workmanship. It does not cover new physical damage (drops, cracks, pressure), liquid damage, or repairs opened by someone else after ours. Keep your receipt or ticket number.</p>
        </section>

        <section>
          <h2 id="diagnostic">Diagnostic</h2>
          <p>
            {fee > 0
              ? `Diagnostics cost ${formatMoney(fee)}.`
              : "Diagnostics are free."}{" "}
            We check your device, tell you exactly what&apos;s wrong and what it costs, and only start the repair after you say yes. Some problems, like liquid damage, can only be priced after a diagnostic.
          </p>
        </section>

        <section>
          <h2 id="privacy">Your data and privacy during repair</h2>
          <ul>
            <li>We don&apos;t open your photos, messages, or apps. We only test what&apos;s needed to confirm the repair (touch, camera, speakers, charging).</li>
            <li>We may ask for your passcode to test the repair. You can stay with the device while we test, or change your passcode afterwards.</li>
            <li>Most repairs don&apos;t affect your data, but any device can fail. Please back up before your repair if you can.</li>
            <li>Your name and phone number are used only to contact you about your repair. We never sell your information.</li>
          </ul>
        </section>

        <section>
          <h2 id="pricing">Pricing</h2>
          <ul>
            <li>Online prices are estimates. Final price is confirmed after a diagnostic, before any work starts.</li>
            <li>Prices can change with part availability. The price we confirm in store is the price you pay.</li>
            <li>No payment is taken online. You pay at pickup.</li>
            <li>Walk-ins are always welcome. Booking a drop-off time is optional.</li>
          </ul>
        </section>

        <section>
          <h2 id="reservations">Accessory reservations</h2>
          <p>Reserved items are held for {settings.reservationHoldHours} hours from your chosen pickup time, then go back on the shelf. Pay at pickup.</p>
        </section>
      </div>
    </div>
  );
}
