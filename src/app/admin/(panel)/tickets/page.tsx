import Link from "next/link";
import { db } from "@/lib/db";
import { TICKET_STATUSES, TICKET_STATUS_LABELS, formatTicketNumber, type TicketStatus } from "@/lib/constants";
import { formatLocalDateTime } from "@/lib/notify/messages";

export const metadata = { title: "Tickets" };

export default async function TicketsAdmin({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const sp = await searchParams;
  const status = TICKET_STATUSES.includes(sp.status as TicketStatus) ? sp.status : undefined;
  const q = sp.q?.trim().slice(0, 40);
  const num = q ? Number(q.replace(/^WP-?/i, "")) : NaN;
  const tickets = await db.ticket.findMany({
    where: {
      ...(status ? { status } : { status: { not: "picked_up" } }),
      ...(q ? { OR: [...(Number.isInteger(num) ? [{ number: num }] : []), { customerName: { contains: q } }, { phoneLast4: q }, { deviceLabel: { contains: q } }] } : {}),
    },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Tickets</h1>
        <Link href="/admin/tickets/new" className="btn-primary btn-sm ml-auto">New ticket</Link>
      </div>
      <form className="flex flex-wrap items-end gap-2" method="get">
        <div><label htmlFor="q" className="label">Search</label><input id="q" name="q" defaultValue={q} className="input" placeholder="WP-1001, name, last 4" /></div>
        <div>
          <label htmlFor="status" className="label">Status</label>
          <select id="status" name="status" defaultValue={status ?? ""} className="input">
            <option value="">All open</option>
            {TICKET_STATUSES.map((s) => <option key={s} value={s}>{TICKET_STATUS_LABELS[s]}</option>)}
          </select>
        </div>
        <button className="btn-secondary btn-sm">Filter</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[36rem] text-left text-sm">
          <thead className="border-b bg-slate-50 text-slate-600"><tr><th className="p-3">Ticket</th><th className="p-3">Customer</th><th className="p-3">Device</th><th className="p-3">Status</th><th className="p-3">Updated</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {tickets.map((t) => (
              <tr key={t.id}>
                <td className="p-3"><Link href={`/admin/tickets/${t.id}`} className="font-semibold text-accent hover:underline">{formatTicketNumber(t.number)}</Link></td>
                <td className="p-3">{t.customerName} <span className="text-slate-500">··{t.phoneLast4}</span></td>
                <td className="p-3">{t.deviceLabel}<span className="block text-xs text-slate-600">{t.issueSummary}</span></td>
                <td className="p-3">{TICKET_STATUS_LABELS[t.status as TicketStatus]}</td>
                <td className="p-3 text-slate-600">{formatLocalDateTime(t.updatedAt)}</td>
              </tr>
            ))}
            {tickets.length === 0 && <tr><td colSpan={5} className="p-4 text-slate-600">No tickets.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
