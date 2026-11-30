import Link from "next/link";
import { store } from "@/config/store";
import { Estimator } from "@/components/estimator/Estimator";
import { OpenChip } from "@/components/OpenChip";
import { FindUs } from "@/components/FindUs";
import { Testimonials } from "@/components/Testimonials";
import { BagIcon, ClockIcon, ShieldIcon, StarIcon, TagIcon, ArrowRightIcon } from "@/components/Icons";
import { getEstimatorProps, getIssueSummaries } from "@/lib/catalog";
import { getHours, getSettings, nearbyAreasFrom } from "@/lib/settings";
import { formatEta, formatMoney } from "@/lib/pricing";
import { db } from "@/lib/db";

export const revalidate = 300;

export default async function HomePage() {
  const [estimatorProps, hours, settings, summaries, testimonials] = await Promise.all([
    getEstimatorProps(),
    getHours(),
    getSettings(),
    getIssueSummaries(),
    db.testimonial.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { date: "desc" }], take: 6 }),
  ]);
  const areas = nearbyAreasFrom(settings);
  const popular = summaries.filter((s) => s.fromCents != null).slice(0, 6);
  const quick = summaries.filter((s) => s.typicalEtaMinutes != null && s.typicalEtaMinutes <= settings.shopWhileRepairMaxMinutes);

  return (
    <>
      {/* HERO: estimator above the fold on phones */}
      <section className="bg-gradient-to-b from-accent-soft to-white">
        <div className="container-page grid gap-6 pb-10 pt-5 sm:pt-8 lg:grid-cols-[1fr_1.15fr] lg:items-start lg:gap-10 lg:pt-12">
          <div className="lg:pt-6">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl">
              Phone &amp; iPad repair in Plano, <span className="text-accent">done while you shop.</span>
            </h1>
            {/* Stacked on phones so the chip text changing after load can't shift the estimator (CLS). */}
            <div className="mt-3 flex flex-col items-start gap-2 sm:flex-row sm:items-center">
              <OpenChip rules={hours.rules} holidays={hours.holidays} tz={store.timezone} />
              <a href={store.google.mapsUrl} target="_blank" rel="noopener noreferrer" className="chip min-h-8 bg-white text-slate-800 ring-1 ring-slate-200 hover:ring-slate-400">
                <StarIcon className="h-4 w-4 text-amber-500" />
                {store.google.rating} · {store.google.reviewCount} Google reviews
              </a>
            </div>
            <p className="mt-4 hidden text-lg text-slate-700 lg:block">
              Customers call us the cheapest in Plano. Most screens and batteries are done in about an hour, every repair has a warranty, and phone repairs come with free tempered glass.
            </p>
            <ul className="mt-6 hidden space-y-2 text-slate-800 lg:block">
              <li>• Inside Jusgo Supermarket, Suite 202</li>
              <li>• Free diagnostic. Walk-ins welcome.</li>
              <li>• iPhone 6 through iPhone 17, iPad, Samsung and Pixel</li>
            </ul>
          </div>
          <Estimator {...estimatorProps} />
        </div>
      </section>

      {/* TRUST STRIP */}
      <section aria-label="Why Wireless Place" className="border-y border-slate-200 bg-white">
        <ul className="container-page grid grid-cols-2 gap-4 py-6 lg:grid-cols-4">
          {[
            { icon: TagIcon, title: "Low prices", text: "Customers call us the cheapest in Plano" },
            { icon: ClockIcon, title: "Same-day repairs", text: "Most screens & batteries in about an hour" },
            { icon: ShieldIcon, title: "Warranty included", text: "On every repair, parts and labor" },
            { icon: StarIcon, title: `${store.google.rating} on Google`, text: `${store.google.reviewCount} reviews` },
          ].map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3">
              <span className="rounded-xl bg-accent-soft p-2 text-accent">
                <Icon className="h-5 w-5" />
              </span>
              <span>
                <span className="block font-semibold text-slate-900">{title}</span>
                <span className="block text-sm text-slate-600">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* POPULAR REPAIRS */}
      <section aria-labelledby="popular-title" className="container-page py-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="popular-title" className="h2">
            Popular repairs
          </h2>
          <Link href="/repairs" className="link inline-flex min-h-11 items-center gap-1">
            All repairs &amp; prices <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {popular.map((s) => (
            <li key={s.slug}>
              <Link href={`/estimate?issue=${s.slug}`} className="card flex h-full flex-col p-5 hover:border-accent">
                <span className="text-lg font-semibold text-slate-900">{s.name}</span>
                <span className="mt-1 text-slate-600">{s.description}</span>
                <span className="mt-4 flex items-baseline justify-between">
                  <span className="text-slate-900">
                    from <strong className="text-xl">{formatMoney(s.fromCents!)}</strong>
                  </span>
                  {s.typicalEtaMinutes != null && <span className="text-sm text-slate-600">about {formatEta(s.typicalEtaMinutes)}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* REPAIR WHILE YOU SHOP */}
      {quick.length > 0 && (
        <section aria-labelledby="shop-while-title" className="bg-slate-50">
          <div className="container-page grid gap-6 py-12 md:grid-cols-2 md:items-center">
            <div>
              <h2 id="shop-while-title" className="h2 flex items-center gap-3">
                <BagIcon className="h-8 w-8 text-accent" /> Repair while you shop
              </h2>
              <p className="mt-3 text-lg text-slate-700">We&apos;re inside Jusgo Supermarket. Drop off your phone, do your grocery run, and pick it up on your way out.</p>
              <ol className="mt-4 space-y-2 text-slate-800">
                <li><strong>1.</strong> Drop off at our counter (Suite 202)</li>
                <li><strong>2.</strong> Shop at Jusgo</li>
                <li><strong>3.</strong> Pick up your fixed phone</li>
              </ol>
            </div>
            <div className="card p-5">
              <p className="font-semibold text-slate-900">Usually ready while you shop:</p>
              <ul className="mt-3 divide-y divide-slate-200">
                {quick.map((s) => (
                  <li key={s.slug} className="flex min-h-11 items-center justify-between py-2">
                    <Link href={`/estimate?issue=${s.slug}`} className="font-medium text-slate-900 hover:underline">
                      {s.name}
                    </Link>
                    <span className="text-slate-600">about {formatEta(s.typicalEtaMinutes!)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-sm text-slate-600">Times are typical. We&apos;ll confirm when you drop off.</p>
            </div>
          </div>
        </section>
      )}

      {/* TESTIMONIALS */}
      <div className="container-page py-12">
        <Testimonials items={testimonials} />
      </div>

      {/* FIND US */}
      <div className="container-page py-12">
        <FindUs note={settings.findUsNote} rules={hours.rules} holidays={hours.holidays} />
        <p className="mt-6 text-slate-700">
          Serving {areas.slice(0, -1).join(", ")}
          {areas.length > 1 ? ` and ${areas.at(-1)}` : areas[0]}. A short drive from anywhere in Collin County.
        </p>
      </div>
    </>
  );
}
