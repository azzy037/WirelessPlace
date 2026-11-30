"use client";

import { useState } from "react";
import { Field, postJson } from "./Field";
import { formatMoney } from "@/lib/pricing";
import { CheckIcon } from "../Icons";

type Ticket = {
  number: string;
  device: string;
  repair: string;
  status: string;
  statusLabel: string;
  steps: { key: string; label: string }[];
  note: string;
  quotedCents: number | null;
  updatedAt: string;
};

export function TrackForm() {
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setMessage(null);
    setErrors({});
    const res = await postJson("/api/track", { ticket: f.get("ticket"), last4: f.get("last4") });
    setBusy(false);
    if (res.ok) {
      setTicket(res.data.ticket as Ticket);
      return;
    }
    setTicket(null);
    setErrors(res.data.errors ?? {});
    setMessage(res.data.message ?? "Something went wrong.");
  }

  const currentIdx = ticket ? ticket.steps.findIndex((s) => s.key === ticket.status) : -1;
  const pickedUp = ticket?.status === "picked_up";

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} noValidate className="card grid gap-4 p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
        <Field label="Ticket number" name="ticket" placeholder="WP-1042" autoComplete="off" required error={errors.ticket} />
        <Field label="Last 4 digits of your phone" name="last4" inputMode="numeric" maxLength={4} pattern="\d{4}" autoComplete="off" required error={errors.last4} />
        <button type="submit" className="btn-primary sm:mt-6" disabled={busy}>{busy ? "Checking…" : "Check status"}</button>
      </form>

      {message && <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-800">{message}</p>}

      {ticket && (
        <section aria-live="polite" aria-labelledby="status-title" className="card p-5" data-testid="track-result">
          <p className="text-sm text-slate-600">{ticket.number} · {ticket.device}</p>
          <h2 id="status-title" className="mt-1 text-2xl font-bold text-slate-900">{ticket.statusLabel}</h2>
          {ticket.repair && <p className="text-slate-700">{ticket.repair}</p>}
          {ticket.note && <p className="mt-3 rounded-xl bg-accent-soft p-3 text-slate-900">{ticket.note}</p>}

          <ol className="mt-6 space-y-0">
            {ticket.steps.map((s, i) => {
              const done = pickedUp || i < currentIdx;
              const current = !pickedUp && i === currentIdx;
              return (
                <li key={s.key} className="relative flex gap-3 pb-5 last:pb-0" aria-current={current ? "step" : undefined}>
                  {i < ticket.steps.length - 1 && <span aria-hidden className={`absolute left-[15px] top-8 h-[calc(100%-2rem)] w-0.5 ${done ? "bg-accent" : "bg-slate-200"}`} />}
                  <span aria-hidden className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 ${done ? "border-accent bg-accent text-white" : current ? "border-accent bg-white text-accent" : "border-slate-300 bg-white text-slate-400"}`}>
                    {done ? <CheckIcon className="h-4 w-4" /> : <span className="text-sm font-bold">{i + 1}</span>}
                  </span>
                  <span className={`pt-1 ${current ? "font-bold text-slate-900" : done ? "text-slate-800" : "text-slate-500"}`}>
                    {s.label}
                    <span className="sr-only">{done ? " (done)" : current ? " (current)" : ""}</span>
                  </span>
                </li>
              );
            })}
          </ol>
          {pickedUp && <p className="mt-4 font-medium text-green-800">Picked up. Thanks for choosing us!</p>}
          {ticket.quotedCents != null && <p className="mt-4 text-slate-700">Quoted price: <strong>{formatMoney(ticket.quotedCents)}</strong></p>}
          <p className="mt-2 text-sm text-slate-600">Last updated {new Date(ticket.updatedAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Chicago" })}</p>
        </section>
      )}
    </div>
  );
}
