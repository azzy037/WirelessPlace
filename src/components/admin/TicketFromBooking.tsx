"use client";

import { useActionState } from "react";
import { createTicket } from "@/app/admin/actions/orders";

export function TicketFromBooking({ bookingId }: { bookingId: number }) {
  const [state, action, pending] = useActionState(createTicket, null);
  return (
    <form action={action}>
      <input type="hidden" name="bookingId" value={bookingId} />
      <button className="btn-primary btn-sm" disabled={pending}>Check in → ticket</button>
      {state && !state.ok && <span className="ml-2 text-xs text-red-700">{state.message}</span>}
    </form>
  );
}
