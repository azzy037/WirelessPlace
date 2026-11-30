import type { Metadata } from "next";
import Link from "next/link";
import { getIssueSummaries, getRepairPageCombos, sortModels } from "@/lib/catalog";
import { formatEta, formatMoney, formatWarranty } from "@/lib/pricing";
import { getSettings, nearbyAreasFrom } from "@/lib/settings";
import { GlassIcon } from "@/components/Icons";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Repair Services & Prices",
  description: "iPhone, iPad, Samsung and Pixel repair prices in Plano, TX: screens, batteries, charging ports, back glass, cameras and more. Most repairs same day.",
  alternates: { canonical: "/repairs" },
};

function warrantyRange(min: number | null, max: number | null) {
  if (!min || !max) return null;
  return min === max ? formatWarranty(min) : `${formatWarranty(min).replace(" warranty", "")} to ${formatWarranty(max)}`;
}

export default async function RepairsPage() {
  const [summaries, combos, settings] = await Promise.all([getIssueSummaries(), getRepairPageCombos(), getSettings()]);
  const areas = nearbyAreasFrom(settings);

  // Group repair pages by model for the price index.
  const byModel = new Map<string, { name: string; year: number | null; brand: string; links: { slug: string; issueName: string; sortOrder: number }[] }>();
  for (const c of combos) {
    const m = byModel.get(c.modelSlug) ?? { name: c.modelName, year: c.year, brand: c.brand, links: [] };
    m.links.push({ slug: c.slug, issueName: c.issueName, sortOrder: c.sortOrder });
    byModel.set(c.modelSlug, m);
  }
  const models = sortModels([...byModel.entries()].map(([slug, v]) => ({ slug, ...v })));
  const brands = [...new Set(models.map((m) => m.brand))];

  return (
    <div className="container-page py-8">
      <h1 className="h1">Repair services &amp; prices</h1>
      <p className="mt-2 max-w-2xl text-lg text-slate-700">
        Honest, low prices on iPhone, iPad, Samsung and Pixel repair, with most fixes done the same day. Customers come from {areas.join(", ")} and beyond.
      </p>
      <p className="mt-3 inline-flex items-center gap-2 rounded-xl bg-accent-soft px-3 py-2 font-medium text-slate-900">
        <GlassIcon className="h-5 w-5 text-accent" /> Free tempered glass with phone repairs
      </p>

      <section aria-labelledby="by-issue" className="mt-10">
        <h2 id="by-issue" className="h2">By repair</h2>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {summaries.map((s) => (
            <li key={s.slug} className="card flex flex-col p-5">
              <h3 className="text-lg font-semibold text-slate-900">{s.name}</h3>
              <p className="mt-1 text-slate-600">{s.description}</p>
              <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
                <div>
                  <dt className="text-slate-600">Price</dt>
                  <dd className="text-base font-semibold text-slate-900">{s.fromCents != null ? `from ${formatMoney(s.fromCents)}` : "Free diagnostic"}</dd>
                </div>
                <div>
                  <dt className="text-slate-600">Typical time</dt>
                  <dd className="text-base font-semibold text-slate-900">{s.typicalEtaMinutes != null ? formatEta(s.typicalEtaMinutes) : "Varies"}</dd>
                </div>
                {warrantyRange(s.minWarrantyDays, s.maxWarrantyDays) && (
                  <div className="col-span-2">
                    <dt className="text-slate-600">Warranty</dt>
                    <dd className="font-medium text-slate-900">{warrantyRange(s.minWarrantyDays, s.maxWarrantyDays)}</dd>
                  </div>
                )}
              </dl>
              <Link href={`/estimate?issue=${s.slug}`} className="btn-primary mt-4">
                Get my price
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="by-model" className="mt-14">
        <h2 id="by-model" className="h2">Prices by model</h2>
        {brands.map((brand) => (
          <div key={brand} className="mt-6">
            <h3 className="text-lg font-semibold text-slate-900">{brand}</h3>
            <ul className="mt-2 divide-y divide-slate-200 rounded-2xl border border-slate-200">
              {models
                .filter((m) => m.brand === brand)
                .map((m) => (
                  <li key={m.slug} className="flex flex-col gap-1 p-3 sm:flex-row sm:items-center sm:gap-4">
                    <span className="w-56 shrink-0 font-medium text-slate-900">{m.name}</span>
                    <span className="flex flex-wrap gap-x-3">
                      {m.links
                        .sort((a, b) => a.sortOrder - b.sortOrder)
                        .map((l) => (
                          <Link key={l.slug} href={`/repairs/${l.slug}`} className="inline-flex min-h-11 items-center text-accent hover:underline">
                            {l.issueName.replace(/ (replacement|repair)$/i, "")}
                          </Link>
                        ))}
                    </span>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}
