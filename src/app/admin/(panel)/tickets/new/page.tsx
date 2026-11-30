import Link from "next/link";
import { AdminForm, AField } from "@/components/admin/AdminForm";
import { createTicket } from "../../../actions/orders";

export const metadata = { title: "New ticket" };

export default function NewTicket() {
  return (
    <div className="max-w-2xl space-y-4">
      <Link href="/admin/tickets" className="link text-sm">← Tickets</Link>
      <h1 className="text-2xl font-bold text-slate-900">New ticket (walk-in)</h1>
      <p className="text-slate-600">For booked customers, use &ldquo;Check in → ticket&rdquo; on the Bookings page instead.</p>
      <AdminForm action={createTicket} submitLabel="Create ticket" className="card space-y-4 p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <AField label="Customer name" name="customerName" required />
          <AField label="Mobile phone" name="phone" type="tel" required hint="Customer uses the last 4 digits to track" />
          <AField label="Email" name="email" type="email" hint="For status emails (optional)" />
          <AField label="Device" name="deviceLabel" required placeholder="iPhone 14 Pro" />
          <AField label="Repair" name="issueSummary" placeholder="Screen replacement (Premium)" className="sm:col-span-2" />
          <AField label="Quoted price ($)" name="quoted" inputMode="decimal" />
        </div>
      </AdminForm>
    </div>
  );
}
