"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { clearCart, setQty, useCart, MAX_QTY } from "@/lib/cart";
import { formatMoney } from "@/lib/pricing";
import { Field, Honeypot, TextArea, postJson } from "./Field";

type Slot = { startsAt: string; label: string };
const noopSubscribe = () => () => {};

function dayLabel(d: string) {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day, 12)).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}

export function CartView({ dates }: { dates: string[] }) {
  const items = useCart();
  const router = useRouter();
  const [date, setDate] = useState(dates[0] ?? "");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [pickupAt, setPickupAt] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // true only in the browser (the cart lives in localStorage)
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);

  useEffect(() => {
    if (!date) return;
    fetch(`/api/slots?date=${date}&kind=pickup`)
      .then((r) => r.json())
      .then((d: { slots: Slot[] }) => setSlots(d.slots ?? []))
      .catch(() => setSlots([]));
  }, [date]);

  const total = items.reduce((s, i) => s + i.priceCents * i.qty, 0);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setMessage(null);
    const res = await postJson("/api/reservations", {
      name: f.get("name"),
      phone: f.get("phone"),
      email: f.get("email") || undefined,
      note: f.get("note") || "",
      website: f.get("website") || "",
      pickupAt,
      items: items.map((i) => ({ productId: i.productId, qty: i.qty })),
    });
    setBusy(false);
    if (res.ok) {
      clearCart();
      router.push(res.data.code ? `/shop/reserved?code=${res.data.code}` : "/shop/reserved");
      return;
    }
    setErrors(res.data.errors ?? {});
    setMessage(res.data.message ?? "Something went wrong. Please call us.");
  }

  if (!mounted) return <div className="mt-6 h-40 animate-pulse rounded-2xl bg-slate-100" aria-label="Loading cart" />;

  if (items.length === 0) {
    return (
      <div className="mt-6 rounded-2xl bg-slate-50 p-6 text-slate-700">
        Your cart is empty. <Link href="/shop" className="link">Browse accessories</Link>
      </div>
    );
  }

  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_1fr]">
      <section aria-labelledby="cart-items">
        <h2 id="cart-items" className="sr-only">Items</h2>
        <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200">
          {items.map((i) => (
            <li key={i.productId} className="flex flex-wrap items-center gap-3 p-4">
              <Link href={`/shop/${i.slug}`} className="min-w-0 flex-1 font-medium text-slate-900 hover:underline">{i.name}</Link>
              <label className="sr-only" htmlFor={`qty-${i.productId}`}>Quantity for {i.name}</label>
              <select id={`qty-${i.productId}`} className="input w-20" value={i.qty} onChange={(e) => setQty(i.productId, Number(e.target.value))}>
                {Array.from({ length: MAX_QTY }, (_, n) => n + 1).map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
              <span className="w-20 text-right font-semibold text-slate-900">{formatMoney(i.priceCents * i.qty)}</span>
              <button type="button" className="btn-ghost btn-sm" onClick={() => setQty(i.productId, 0)} aria-label={`Remove ${i.name}`}>Remove</button>
            </li>
          ))}
        </ul>
        <p className="mt-3 flex justify-between px-1 text-lg">
          <span>Total (pay at pickup)</span>
          <strong>{formatMoney(total)}</strong>
        </p>
        <p className="px-1 text-sm text-slate-600">Prices and stock are confirmed when you reserve. Tax may apply in store.</p>
      </section>

      <section aria-labelledby="reserve-title" className="card p-5">
        <h2 id="reserve-title" className="text-xl font-semibold text-slate-900">Reserve for pickup</h2>
        <form onSubmit={onSubmit} noValidate className="mt-4 space-y-4">
          <Field label="Name" name="name" autoComplete="name" required error={errors.name} />
          <Field label="Mobile phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required error={errors.phone} />
          <Field label="Email" name="email" type="email" autoComplete="email" optional error={errors.email} hint="Get a confirmation email." />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pickup-date" className="label">Pickup day</label>
              <select id="pickup-date" className="input" value={date} onChange={(e) => {
                  setPickupAt("");
                  setDate(e.target.value);
                }}>
                {dates.map((d) => <option key={d} value={d}>{dayLabel(d)}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="pickup-time" className="label">Time</label>
              <select id="pickup-time" className="input" value={pickupAt} onChange={(e) => setPickupAt(e.target.value)} aria-invalid={!!errors.pickupAt || undefined} required>
                <option value="">Choose…</option>
                {slots.map((s) => <option key={s.startsAt} value={s.startsAt}>{s.label}</option>)}
              </select>
            </div>
          </div>
          {errors.pickupAt && <p className="field-error">{errors.pickupAt}</p>}
          <TextArea label="Note" name="note" optional maxLength={300} />
          <Honeypot />
          {message && <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">{message}</p>}
          <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? "Reserving…" : "Reserve for pickup"}</button>
          <p className="text-sm text-slate-600">No payment online. Pay when you pick up.</p>
        </form>
      </section>
    </div>
  );
}
