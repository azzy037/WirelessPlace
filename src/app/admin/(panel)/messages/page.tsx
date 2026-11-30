import { db } from "@/lib/db";
import { formatPhone } from "@/lib/validation";
import { formatLocalDateTime } from "@/lib/notify/messages";
import { markMessageHandled } from "../../actions/orders";

export const metadata = { title: "Messages" };

export default async function MessagesAdmin() {
  const msgs = await db.contactRequest.findMany({ orderBy: [{ handled: "asc" }, { createdAt: "desc" }], take: 200 });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">Messages &amp; quote requests</h1>
      {msgs.length === 0 && <p className="text-slate-600">No messages yet.</p>}
      <ul className="space-y-3">
        {msgs.map((m) => (
          <li key={m.id} className={`card p-4 ${m.handled ? "opacity-60" : ""}`}>
            <p className="text-sm text-slate-600">{formatLocalDateTime(m.createdAt)}</p>
            <p className="font-semibold">{m.name} · <a href={`tel:+1${m.phone}`} className="text-accent">{formatPhone(m.phone)}</a>{m.email && ` · ${m.email}`}</p>
            {m.device && <p className="text-sm font-medium">Device: {m.device}</p>}
            <p className="mt-1 whitespace-pre-line text-slate-800">{m.message}</p>
            <form action={markMessageHandled} className="mt-2">
              <input type="hidden" name="id" value={m.id} />
              <input type="hidden" name="handled" value={m.handled ? "" : "on"} />
              <button className="btn-secondary btn-sm">{m.handled ? "Mark as new" : "Mark handled"}</button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
