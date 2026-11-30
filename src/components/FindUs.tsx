import { fullAddress, store, telHref } from "@/config/store";
import { weeklyHoursRows, type HolidayInput, type HoursRuleInput } from "@/lib/hours";
import { zonedParts } from "@/lib/tz";
import { OpenChip } from "./OpenChip";
import { MapPinIcon, PhoneIcon } from "./Icons";

export function FindUs({
  note,
  rules,
  holidays,
  headingLevel = "h2",
  id = "find-us",
}: {
  note: string;
  rules: HoursRuleInput[];
  holidays: HolidayInput[];
  headingLevel?: "h1" | "h2";
  id?: string;
}) {
  const H = headingLevel;
  const today = zonedParts(new Date(), store.timezone).dateStr;
  const upcoming = holidays.filter((h) => h.date >= today).slice(0, 3);
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="grid gap-6 lg:grid-cols-2">
      <div>
        <H id={`${id}-title`} className={headingLevel === "h1" ? "h1" : "h2"}>
          Find us
        </H>
        <p className="mt-3 inline-flex items-center gap-2 rounded-xl bg-accent-soft px-3 py-2 text-lg font-semibold text-slate-900">
          <MapPinIcon className="h-5 w-5 text-accent" />
          Inside Jusgo Supermarket, Suite 202
        </p>
        <address className="mt-3 not-italic text-slate-700">
          {fullAddress}
          <br />
          {store.address.plaza}
        </address>
        {note && (
          <div className="mt-4 rounded-xl border border-slate-200 p-4">
            <p className="font-semibold text-slate-900">How to find us</p>
            <p className="mt-1 whitespace-pre-line text-slate-700">{note}</p>
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <a href={store.google.directionsUrl} className="btn-primary" target="_blank" rel="noopener noreferrer">
            Get directions
          </a>
          <a href={telHref()} className="btn-secondary">
            <PhoneIcon className="h-5 w-5" /> {store.phone.display}
          </a>
        </div>
        <div className="mt-6">
          <div className="flex flex-wrap items-center gap-3">
            <p className="font-semibold text-slate-900">Hours</p>
            <OpenChip rules={rules} holidays={holidays} tz={store.timezone} />
          </div>
          <dl className="mt-2 space-y-1 text-slate-700">
            {weeklyHoursRows(rules).map((r) => (
              <div key={r.days} className="flex gap-3">
                <dt className="w-20 shrink-0 font-medium">{r.days}</dt>
                <dd>{r.hours}</dd>
              </div>
            ))}
          </dl>
          {upcoming.length > 0 && (
            <ul className="mt-2 text-sm text-slate-700">
              {upcoming.map((h) => (
                <li key={h.date}>
                  <strong>{h.label || "Holiday"}</strong> ({h.date}): {h.closed ? "Closed" : "Special hours"}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
        <iframe
          title="Map: Wireless Place inside Jusgo Supermarket, 240 Legacy Dr, Plano"
          src={store.google.embedUrl}
          className="h-80 w-full lg:h-full lg:min-h-96"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
    </section>
  );
}
