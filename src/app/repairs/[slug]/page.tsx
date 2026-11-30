import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getModelPrices, getRepairPageCombos, resolveRepairSlug } from "@/lib/catalog";
import { getSettings, nearbyAreasFrom } from "@/lib/settings";
import { db } from "@/lib/db";
import { formatEta, formatMoney, formatPrice, formatWarranty, tierOptions, encodeSelections } from "@/lib/pricing";
import { store, telHref } from "@/config/store";
import { JsonLd } from "@/components/JsonLd";
import { CheckIcon, ClockIcon, GlassIcon, ShieldIcon } from "@/components/Icons";

export const revalidate = 300;
export const dynamicParams = true;

export async function generateStaticParams() {
  return (await getRepairPageCombos()).map((c) => ({ slug: c.slug }));
}

async function load(slug: string) {
  if (!/^[a-z0-9-]{3,140}$/.test(slug)) return null;
  const resolved = await resolveRepairSlug(slug);
  if (!resolved) return null;
  const [rows, tiers] = await Promise.all([getModelPrices(resolved.model.id), db.repairTier.findMany()]);
  const options = tierOptions(rows, resolved.issue.slug, tiers);
  if (options.length === 0) return null;
  return { ...resolved, rows, options };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const d = await load(slug);
  if (!d) return {};
  const from = Math.min(...d.options.map((o) => o.min));
  const title = `${d.model.name} ${d.issue.name} in Plano, TX`;
  return {
    title,
    description: `${d.model.name} ${d.issue.name.toLowerCase()} in Plano from ${formatMoney(from)}, usually ready in ${formatEta(d.options[0].etaMinutes)}. Warranty included. Inside Jusgo Supermarket, walk-ins welcome.`,
    alternates: { canonical: `/repairs/${slug}` },
    openGraph: { title, url: `/repairs/${slug}` },
  };
}

export default async function RepairModelPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const d = await load(slug);
  if (!d) notFound();
  const settings = await getSettings();
  const areas = nearbyAreasFrom(settings);
  const { model, issue, options, rows } = d;
  const from = Math.min(...options.map((o) => o.min));
  const eta = options[0].etaMinutes;
  const anyGlass = options.some((o) => o.includesFreeGlass);
  const multiTier = options.length > 1;
  const placeholder = rows.some((r) => r.issueSlug === issue.slug && r.isPlaceholder);
  const otherCombos = (await getRepairPageCombos()).filter((c) => c.modelSlug === model.slug && c.issueSlug !== issue.slug).sort((a, b) => a.sortOrder - b.sortOrder);
  const estimateHref = `/estimate?model=${model.slug}&issues=${encodeURIComponent(encodeSelections([{ issueSlug: issue.slug }]))}`;
  const bookHref = `/book?model=${model.slug}&issues=${encodeURIComponent(issue.slug)}`;
  const short = issue.name.toLowerCase();
  const diagnosticText = settings.diagnosticFeeCents > 0 ? `a ${formatMoney(settings.diagnosticFeeCents)} diagnostic` : "a free diagnostic";

  const faqs = [
    {
      q: `How much is ${model.name} ${short} in Plano?`,
      a: multiTier
        ? `It starts at ${formatMoney(from)} for a ${options[0].tier.name.toLowerCase()} part. ${options.map((o) => `${o.tier.name}: ${formatPrice(o.min, o.max)}`).join(". ")}. The final price is confirmed after ${diagnosticText}.`
        : `${formatPrice(options[0].min, options[0].max)}. The final price is confirmed after ${diagnosticText}.`,
    },
    { q: "How long does it take?", a: `Usually about ${formatEta(eta)}. Many customers drop it off and shop at Jusgo Supermarket while they wait.` },
    {
      q: "Is there a warranty?",
      a: multiTier ? `Yes. ${options.map((o) => `${o.tier.name} parts: ${formatWarranty(o.warrantyDays)}`).join(". ")}.` : `Yes, a ${formatWarranty(options[0].warrantyDays)} on parts and labor.`,
    },
    ...(multiTier
      ? [{ q: "What's the difference between part options?", a: options.map((o) => `${o.tier.name}: ${o.tier.description}`).join(" ") }]
      : []),
    { q: "Do I need an appointment?", a: "No. Walk-ins are always welcome. You can also book a drop-off time online so we're ready for you." },
    { q: "Will I lose my data?", a: `A ${short} doesn't normally touch your data, but we always recommend a backup first. We don't need to access your photos or messages.` },
  ];

  return (
    <div className="container-page max-w-4xl py-8">
      <nav aria-label="Breadcrumb" className="text-sm text-slate-600">
        <Link href="/repairs" className="hover:underline">Repairs</Link> <span aria-hidden>/</span> {model.name}
      </nav>
      <h1 className="h1 mt-2">
        {model.name} {issue.name} in Plano, TX
      </h1>
      <p className="mt-3 text-lg text-slate-700">
        {issue.description} We fix it at our counter inside Jusgo Supermarket, usually in about {formatEta(eta)}.
      </p>

      <div className="mt-6 grid gap-6 md:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="price-title" className="card p-5">
          <h2 id="price-title" className="text-xl font-semibold text-slate-900">Price</h2>
          <table className="mt-3 w-full text-left">
            <thead>
              <tr className="border-b border-slate-200 text-sm text-slate-600">
                <th scope="col" className="py-2 font-medium">Part</th>
                <th scope="col" className="py-2 font-medium">Warranty</th>
                <th scope="col" className="py-2 text-right font-medium">Price</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {options.map((o) => (
                <tr key={o.tier.slug}>
                  <th scope="row" className="py-3 pr-2 align-top font-medium text-slate-900">
                    {o.tier.name}
                    <span className="block text-sm font-normal text-slate-600">{o.tier.description}</span>
                  </th>
                  <td className="py-3 pr-2 align-top text-slate-800">{formatWarranty(o.warrantyDays).replace(" warranty", "")}</td>
                  <td className="whitespace-nowrap py-3 text-right align-top text-lg font-bold text-slate-900">{formatPrice(o.min, o.max)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-sm text-slate-600">Estimate only. Final price confirmed after {diagnosticText}.</p>
          {placeholder && (
            <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900 ring-1 ring-amber-200">Sample pricing, not yet confirmed by the store.</p>
          )}
        </section>

        <aside className="space-y-3">
          <ul className="card space-y-3 p-5 text-slate-800">
            <li className="flex items-center gap-2"><ClockIcon className="h-5 w-5 text-accent" /> Ready in about {formatEta(eta)}</li>
            <li className="flex items-center gap-2"><ShieldIcon className="h-5 w-5 text-accent" /> Warranty on parts &amp; labor</li>
            {anyGlass && <li className="flex items-center gap-2"><GlassIcon className="h-5 w-5 text-accent" /> Free tempered glass included</li>}
            <li className="flex items-center gap-2"><CheckIcon className="h-5 w-5 text-accent" /> Walk-ins welcome</li>
          </ul>
          <Link href={bookHref} className="btn-primary w-full">Book this repair</Link>
          <Link href={estimateHref} className="btn-secondary w-full">Add other repairs to estimate</Link>
          <a href={telHref()} className="btn-ghost w-full">Call {store.phone.display}</a>
        </aside>
      </div>

      <section aria-labelledby="faq-title" className="mt-12">
        <h2 id="faq-title" className="h2">Questions</h2>
        <div className="mt-4 divide-y divide-slate-200 rounded-2xl border border-slate-200">
          {faqs.map((f) => (
            <details key={f.q} className="group p-4">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-semibold text-slate-900 [&::-webkit-details-marker]:hidden">
                {f.q}
                <span aria-hidden className="text-xl text-slate-500 group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2 text-slate-700">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {otherCombos.length > 0 && (
        <section aria-labelledby="more-title" className="mt-12">
          <h2 id="more-title" className="text-xl font-semibold text-slate-900">Other {model.name} repairs</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {otherCombos.map((c) => (
              <li key={c.slug}>
                <Link href={`/repairs/${c.slug}`} className="chip min-h-11 bg-slate-100 text-slate-900 hover:bg-slate-200">{c.issueName}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-10 text-slate-700">
        Serving {areas.join(", ")}. Find us inside Jusgo Supermarket, Suite 202, 240 Legacy Dr, Plano. <Link href="/contact" className="link">Directions</Link>
      </p>

      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Repairs", item: `${store.url}/repairs` },
            { "@type": "ListItem", position: 2, name: `${model.name} ${issue.name}`, item: `${store.url}/repairs/${slug}` },
          ],
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Service",
          name: `${model.name} ${issue.name}`,
          serviceType: issue.name,
          provider: { "@id": `${store.url}/#store` },
          areaServed: areas.map((a) => ({ "@type": "City", name: `${a}, TX` })),
          offers: options.map((o) => ({
            "@type": "Offer",
            name: `${o.tier.name} part`,
            priceCurrency: "USD",
            ...(o.min === o.max ? { price: (o.min / 100).toFixed(2) } : { priceSpecification: { "@type": "PriceSpecification", minPrice: (o.min / 100).toFixed(2), maxPrice: (o.max / 100).toFixed(2), priceCurrency: "USD" } }),
          })),
        }}
      />
    </div>
  );
}
