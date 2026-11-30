"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Field, Honeypot, TextArea, postJson } from "./Field";

type Slot = { startsAt: string; label: string; remaining: number };

function dateLabel(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  return {
    weekday: dt.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" }),
    day: dt.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }),
    full: dt.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }),
  };
}

export function BookingForm({
  dates,
  modelSlug,
  issues,
  needsDevice,
}: {
  dates: string[];
  modelSlug?: string;
  issues?: string;
  needsDevice: boolean;
}) {
  const router = useRouter();
  const [date, setDate] = useState<string | null>(dates[0] ?? null);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [slotError, setSlotError] = useState(false);
  const [startsAt, setStartsAt] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function pickDate(d: string | null) {
    setSlots(null);
    setSlotError(false);
    setStartsAt(null);
    setDate(d);
  }

  useEffect(() => {
    if (!date) return;
    let cancelled = false;
    fetch(`/api/slots?date=${date}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: { slots: Slot[] }) => !cancelled && setSlots(d.slots))
      .catch(() => !cancelled && setSlotError(true));
    return () => {
      cancelled = true;
    };
  }, [date]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!startsAt) {
      setErrors({ startsAt: "Pick a drop-off time" });
      setMessage("Pick a drop-off time.");
      return;
    }
    const f = new FormData(e.currentTarget);
    setSubmitting(true);
    setMessage(null);
    const res = await postJson("/api/bookings", {
      name: f.get("name"),
      phone: f.get("phone"),
      email: f.get("email") || undefined,
      notes: f.get("notes") || "",
      device: f.get("device") || "",
      website: f.get("website") || "",
      startsAt,
      modelSlug,
      issues,
    });
    setSubmitting(false);
    if (res.ok) {
      router.push(res.data.code ? `/book/confirmed?code=${res.data.code}` : "/book/confirmed");
      return;
    }
    setErrors(res.data.errors ?? {});
    setMessage(res.data.message ?? "Something went wrong. Please call us.");
    if (res.status === 409 && date) {
      // refresh availability
      pickDate(null);
      setTimeout(() => pickDate(date), 0);
    }
  }

  if (dates.length === 0) {
    return <p className="rounded-xl bg-slate-50 p-4 text-slate-800">Online booking isn&apos;t available right now. Walk in any time we&apos;re open, or call us.</p>;
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <fieldset>
        <legend className="text-lg font-semibold text-slate-900">1. Pick a day</legend>
        <div className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-2" role="radiogroup" aria-label="Drop-off day">
          {dates.map((d) => {
            const l = dateLabel(d);
            const on = d === date;
            return (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={l.full}
                onClick={() => pickDate(d)}
                className={`flex min-h-16 min-w-20 shrink-0 flex-col items-center justify-center rounded-xl border-2 px-3 ${on ? "border-accent bg-accent text-white" : "border-slate-200 bg-white text-slate-900 hover:border-slate-400"}`}
              >
                <span className="text-sm font-medium">{l.weekday}</span>
                <span className="font-semibold">{l.day}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-lg font-semibold text-slate-900">2. Pick a time</legend>
        {slotError && <p role="alert" className="mt-2 text-red-700">Couldn&apos;t load times. Please refresh.</p>}
        {!slots && !slotError && <div className="mt-3 h-24 animate-pulse rounded-xl bg-slate-100" aria-label="Loading times" />}
        {slots && slots.length === 0 && <p className="mt-2 text-slate-700">No times left this day. Try another day or just walk in.</p>}
        {slots && slots.length > 0 && (
          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6" role="radiogroup" aria-label="Drop-off time">
            {slots.map((s) => {
              const full = s.remaining <= 0;
              const on = s.startsAt === startsAt;
              return (
                <button
                  key={s.startsAt}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={full}
                  onClick={() => {
                    setStartsAt(s.startsAt);
                    setErrors((e) => ({ ...e, startsAt: "" }));
                  }}
                  className={`min-h-12 rounded-xl border-2 px-2 text-base font-semibold ${
                    full ? "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400 line-through" : on ? "border-accent bg-accent text-white" : "border-slate-200 bg-white text-slate-900 hover:border-slate-400"
                  }`}
                >
                  {s.label}
                  {full && <span className="sr-only"> (full)</span>}
                </button>
              );
            })}
          </div>
        )}
        {errors.startsAt && <p className="field-error">{errors.startsAt}</p>}
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-lg font-semibold text-slate-900">3. Your details</legend>
        {needsDevice && <Field label="Device" name="device" placeholder="e.g. iPhone 13, cracked screen" required error={errors.device} />}
        <Field label="Name" name="name" autoComplete="name" required error={errors.name} />
        <Field label="Mobile phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required error={errors.phone} hint="We'll only use it about this repair." />
        <Field label="Email" name="email" type="email" autoComplete="email" optional error={errors.email} hint="Get a confirmation email." />
        <TextArea label="Anything we should know?" name="notes" optional error={errors.notes} maxLength={500} />
        <Honeypot />
      </fieldset>

      {message && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">
          {message}
        </p>
      )}
      <button type="submit" className="btn-primary w-full sm:w-auto" disabled={submitting}>
        {submitting ? "Booking…" : "Book drop-off"}
      </button>
      <p className="text-sm text-slate-600">No payment now. You pay at pickup after we confirm the price.</p>
    </form>
  );
}
