import Link from "next/link";
import { fullAddress, store, telHref } from "@/config/store";
import { weeklyHoursRows, type HoursRuleInput } from "@/lib/hours";

export function SiteFooter({ rules, areas }: { rules: HoursRuleInput[]; areas: string[] }) {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-slate-50 pb-24 md:pb-0">
      <div className="container-page grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-bold text-slate-900">{store.name}</p>
          <address className="mt-2 not-italic text-slate-700">
            {store.address.locationNote}
            <br />
            {fullAddress}
          </address>
          <a href={telHref()} className="link mt-2 inline-flex min-h-11 items-center">
            {store.phone.display}
          </a>
        </div>
        <div>
          <p className="font-semibold text-slate-900">Hours</p>
          <dl className="mt-2 space-y-1 text-slate-700">
            {weeklyHoursRows(rules).map((r) => (
              <div key={r.days} className="flex gap-3">
                <dt className="w-20 shrink-0">{r.days}</dt>
                <dd>{r.hours}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-sm text-slate-600">Walk-ins always welcome.</p>
        </div>
        <nav aria-label="Footer">
          <p className="font-semibold text-slate-900">Links</p>
          <ul className="mt-1 text-slate-700">
            {[
              ["/repairs", "Repairs & prices"],
              ["/estimate", "Instant estimate"],
              ["/shop", "Accessories"],
              ["/book", "Book a drop-off"],
              ["/track", "Track your repair"],
              ["/contact", "Contact & directions"],
              ["/policies", "Warranty & policies"],
            ].map(([href, label]) => (
              <li key={href}>
                <Link href={href} className="inline-flex min-h-11 items-center hover:text-slate-900 hover:underline">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <p className="font-semibold text-slate-900">Serving</p>
          <p className="mt-2 text-slate-700">{areas.join(", ")} and the rest of Collin County.</p>
        </div>
      </div>
      <div className="border-t border-slate-200">
        <p className="container-page py-4 text-sm text-slate-600">
          © {new Date().getFullYear()} {store.shortName}. iPhone and iPad are trademarks of Apple Inc. We are an independent repair shop, not affiliated with Apple, Samsung or Google.
        </p>
      </div>
    </footer>
  );
}
