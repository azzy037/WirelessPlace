import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { TICKET_STATUSES, TICKET_STATUS_LABELS, formatTicketNumber, type TicketStatus } from "@/lib/constants";
import { formatLocalDateTime } from "@/lib/notify/messages";
import { formatPhone } from "@/lib/validation";
import { smsEnabled } from "@/lib/notify/sms";
import { AdminForm, ACheck } from "@/components/admin/AdminForm";
import { updateTicket } from "../../../actions/orders";

export const metadata = { title: "Ticket" };

export default async function TicketPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const t = await db.ticket.findUnique({ where: { id: Number((await params).id) || 0 }, include: { events: { orderBy: { createdAt: "desc" } } } });
  if (!t) notFound();
  const created = (await searchParams).created;
  const sms = smsEnabled();
  return (
    <div className="max-w-3xl space-y-4">
      <Link href="/admin/tickets" className="link text-sm">← Tickets</Link>
      {created && (
        <p role="status" className="rounded-xl bg-green-50 p-3 text-green-900">
          Ticket created. Give the customer: <strong>{formatTicketNumber(t.number)}</strong>. They can track it at /track with the last 4 digits of their phone.
        </p>
      )}
      <div className="flex flex-wrap items-baseline gap-3">
        <h1 className="text-2xl font-bold text-slate-900">{formatTicketNumber(t.number)}</h1>
        <span className="chip bg-accent-soft text-accent">{TICKET_STATUS_LABELS[t.status as TicketStatus]}</span>
      </div>
      <div className="card p-5 text-slate-800">
        <p><strong>{t.customerName}</strong> · <a href={`tel:+1${t.phone}`} className="text-accent">{formatPhone(t.phone)}</a>{t.email && ` · ${t.email}`}</p>
        <p>{t.deviceLabel}: {t.issueSummary}</p>
        <p className="text-sm text-slate-600">Opened {formatLocalDateTime(t.createdAt)}</p>
      </div>

      <AdminForm action={updateTicket} submitLabel="Update ticket" className="card space-y-4 p-5">
        <input type="hidden" name="id" value={t.id} />
        <fieldset>
          <legend className="label">Status</legend>
          <div className="flex flex-wrap gap-2">
            {TICKET_STATUSES.map((s) => (
              <label key={s} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border-2 border-slate-200 px-3 has-[:checked]:border-accent has-[:checked]:bg-accent-soft">
                <input type="radio" name="status" value={s} defaultChecked={t.status === s} className="h-4 w-4 accent-[var(--accent)]" />
                {TICKET_STATUS_LABELS[s]}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="quoted" className="label">Quoted price ($)</label>
            <input id="quoted" name="quoted" inputMode="decimal" defaultValue={t.quotedCents != null ? (t.quotedCents / 100).toFixed(2) : ""} className="input" />
          </div>
          <div>
            <label htmlFor="publicNote" className="label">Note for customer (shown on /track)</label>
            <input id="publicNote" name="publicNote" defaultValue={t.publicNote} className="input" maxLength={300} placeholder="Part arrives Thursday" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="internalNote" className="label">Internal notes (staff only)</label>
            <textarea id="internalNote" name="internalNote" defaultValue={t.internalNote} className="input min-h-20" />
          </div>
        </div>
        <fieldset>
          <legend className="label">When status changes, notify customer</legend>
          <div className="flex flex-wrap gap-4">
            {t.email ? <ACheck label="Email" name="notifyEmail" defaultChecked /> : <span className="text-sm text-slate-500">No email on file</span>}
            {sms ? <ACheck label="Text message" name="notifySms" defaultChecked /> : <span className="text-sm text-slate-500">Texting off (set up Twilio to enable)</span>}
          </div>
        </fieldset>
      </AdminForm>

      <section className="card p-5">
        <h2 className="font-semibold">History</h2>
        <ol className="mt-2 space-y-2 text-sm">
          {t.events.map((e) => (
            <li key={e.id} className="flex flex-wrap gap-x-3">
              <span className="text-slate-600">{formatLocalDateTime(e.createdAt)}</span>
              <span className="font-medium">{TICKET_STATUS_LABELS[e.status as TicketStatus] ?? e.status}</span>
              {e.note && <span className="text-slate-700">“{e.note}”</span>}
              {e.notified && <span className="text-green-700">notified: {e.notified}</span>}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
