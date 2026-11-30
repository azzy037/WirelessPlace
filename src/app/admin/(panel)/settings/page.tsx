import { db } from "@/lib/db";
import { getSettings, nearbyAreasFrom } from "@/lib/settings";
import { DAY_NAMES } from "@/lib/constants";
import { formatTime } from "@/lib/hours";
import { AdminForm, AField, ACheck, FieldError } from "@/components/admin/AdminForm";
import { addHoliday, deleteHoliday, saveBusinessSettings, saveContent, saveHours } from "../../actions/settings";

export const metadata = { title: "Settings" };

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export default async function SettingsPage() {
  const [s, rules, holidays] = await Promise.all([
    getSettings(),
    db.hoursRule.findMany({ orderBy: { dayOfWeek: "asc" } }),
    db.holidayOverride.findMany({ orderBy: { date: "asc" } }),
  ]);
  const byDay = (d: number) => rules.find((r) => r.dayOfWeek === d);
  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Settings</h1>

      <section id="hours" className="card p-5">
        <h2 className="text-lg font-semibold">Store hours</h2>
        <p className="text-sm text-slate-600">Used for the &ldquo;Open now&rdquo; badge, booking times and Google structured data. Central time.</p>
        <AdminForm action={saveHours} className="mt-3">
          <div className="space-y-2">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => {
              const r = byDay(d);
              return (
                <div key={d} className="flex flex-wrap items-center gap-3">
                  <span className="w-24 font-medium">{DAY_NAMES[d]}</span>
                  <label className="sr-only" htmlFor={`open_${d}`}>{DAY_NAMES[d]} opens</label>
                  <input id={`open_${d}`} type="time" name={`open_${d}`} defaultValue={hhmm(r?.openMinutes ?? 660)} className="input w-32" />
                  <span aria-hidden>to</span>
                  <label className="sr-only" htmlFor={`close_${d}`}>{DAY_NAMES[d]} closes</label>
                  <input id={`close_${d}`} type="time" name={`close_${d}`} defaultValue={hhmm(r?.closeMinutes ?? 1140)} className="input w-32" />
                  <ACheck label="Closed" name={`closed_${d}`} defaultChecked={r?.closed} />
                </div>
              );
            })}
          </div>
        </AdminForm>
      </section>

      <section id="holidays" className="card p-5">
        <h2 className="text-lg font-semibold">Holiday closures &amp; special hours</h2>
        {holidays.length > 0 && (
          <ul className="mt-2 divide-y divide-slate-100">
            {holidays.map((h) => (
              <li key={h.id} className="flex items-center gap-3 py-2">
                <span className="font-mono">{h.date}</span>
                <span className="flex-1">{h.label || "—"} · {h.closed ? "Closed" : `${formatTime(h.openMinutes!)} – ${formatTime(h.closeMinutes!)}`}</span>
                <form action={deleteHoliday}><input type="hidden" name="id" value={h.id} /><button className="text-sm text-red-700 hover:underline">Remove</button></form>
              </li>
            ))}
          </ul>
        )}
        <AdminForm action={addHoliday} submitLabel="Add date" resetOnSuccess className="mt-3 rounded-xl bg-slate-50 p-3">
          <div className="grid gap-3 sm:grid-cols-5">
            <AField label="Date" name="date" type="date" required />
            <AField label="Label" name="label" placeholder="Thanksgiving" />
            <div>
              <label htmlFor="mode" className="label">Type</label>
              <select id="mode" name="mode" className="input"><option value="closed">Closed all day</option><option value="special">Special hours</option></select>
            </div>
            <AField label="Opens (special)" name="open" type="time" />
            <AField label="Closes (special)" name="close" type="time" />
          </div>
        </AdminForm>
      </section>

      <section id="business" className="card p-5">
        <h2 className="text-lg font-semibold">Pricing, booking &amp; pickup</h2>
        <AdminForm action={saveBusinessSettings} className="mt-3">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <AField label="Diagnostic fee ($)" name="diagnosticFee" inputMode="decimal" defaultValue={(s.diagnosticFeeCents / 100).toFixed(2).replace(/\.00$/, "")} hint="0 = free diagnostic" />
            <div>
              <label htmlFor="dt" className="label">Multi-repair discount</label>
              <select id="dt" name="multiRepairDiscountType" defaultValue={s.multiRepairDiscountType} className="input">
                <option value="none">None</option><option value="flat">$ off each extra repair</option><option value="percent">% off each extra repair</option>
              </select>
              <FieldError name="multiRepairDiscountType" />
            </div>
            <AField label="Discount amount" name="multiRepairDiscountValue" inputMode="decimal" defaultValue={s.multiRepairDiscountType === "flat" ? (s.multiRepairDiscountValue / 100).toString() : String(s.multiRepairDiscountValue)} hint="Dollars or percent. Most expensive repair is full price." />
            <AField label="“Repair while you shop” max ETA (minutes)" name="shopWhileRepairMaxMinutes" inputMode="numeric" defaultValue={s.shopWhileRepairMaxMinutes} />
            <AField label="Drop-off slot length (minutes)" name="slotMinutes" inputMode="numeric" defaultValue={s.slotMinutes} />
            <AField label="Drop-offs per slot" name="slotCapacity" inputMode="numeric" defaultValue={s.slotCapacity} />
            <AField label="Earliest booking (minutes from now)" name="bookingLeadMinutes" inputMode="numeric" defaultValue={s.bookingLeadMinutes} />
            <AField label="Book up to (days ahead)" name="bookingDaysAhead" inputMode="numeric" defaultValue={s.bookingDaysAhead} />
            <AField label="Hold reserved items (hours)" name="reservationHoldHours" inputMode="numeric" defaultValue={s.reservationHoldHours} />
            <AField label="Email for new booking alerts" name="ownerNotifyEmail" type="email" defaultValue={s.ownerNotifyEmail} className="sm:col-span-2" />
            <AField label="Nearby areas (comma separated)" name="nearbyAreas" defaultValue={nearbyAreasFrom(s).join(", ")} className="sm:col-span-2 lg:col-span-3" hint="Used in page copy. We don't create separate city pages." />
            <ACheck label="New price rows include free tempered glass by default (phones)" name="freeGlassDefault" defaultChecked={s.freeGlassDefault} />
          </div>
        </AdminForm>
      </section>

      <section id="content" className="card p-5">
        <h2 className="text-lg font-semibold">Site content</h2>
        <AdminForm action={saveContent} className="mt-3">
          <div className="space-y-4">
            <AField label="Announcement banner" name="announcementText" defaultValue={s.announcementText} placeholder="Closed Thanksgiving Day. Open Friday 11–7." maxLength={200} />
            <ACheck label="Show banner" name="announcementActive" defaultChecked={s.announcementActive} />
            <div>
              <label htmlFor="findUs" className="label">How to find us (entrance, parking)</label>
              {s.findUsNoteIsPlaceholder && <p className="mb-1 text-sm font-semibold text-amber-800">PLACEHOLDER text: please replace with real directions.</p>}
              <textarea id="findUs" name="findUsNote" defaultValue={s.findUsNote} className="input min-h-28" maxLength={1000} />
            </div>
          </div>
        </AdminForm>
      </section>
    </div>
  );
}
