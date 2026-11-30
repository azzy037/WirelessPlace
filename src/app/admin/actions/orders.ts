"use server";

import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { bool, fail, int, money, ok, revalidateSite, str, type ActionState } from "@/lib/admin-helpers";
import { BOOKING_STATUSES, RESERVATION_STATUSES, TICKET_STATUSES, type TicketStatus } from "@/lib/constants";
import { releaseReservation } from "@/lib/shop";
import { normalizePhone } from "@/lib/validation";
import { sendEmail } from "@/lib/notify/email";
import { getSmsProvider, toE164 } from "@/lib/notify/sms";
import { ticketStatusMessage } from "@/lib/notify/messages";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

export async function setBookingStatus(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  const status = str(fd, "status", 20);
  if (!id || !(BOOKING_STATUSES as readonly string[]).includes(status)) return;
  await db.booking.update({ where: { id }, data: { status } });
  revalidatePath("/admin/bookings");
}

export async function setReservationStatus(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  const status = str(fd, "status", 20);
  if (!id || !(RESERVATION_STATUSES as readonly string[]).includes(status)) return;
  if (status === "cancelled" || status === "expired") await releaseReservation(id, status);
  else await db.reservation.update({ where: { id, status: { notIn: ["cancelled", "expired"] } }, data: { status } }).catch(() => null);
  revalidateSite();
}

async function nextTicketNumber() {
  const c = await db.counter.upsert({ where: { name: "ticket" }, update: { value: { increment: 1 } }, create: { name: "ticket", value: 1001 } });
  return c.value;
}

export async function createTicket(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const bookingId = int(fd, "bookingId");
  let name = str(fd, "customerName", 80);
  let phoneRaw = str(fd, "phone", 30);
  let email = str(fd, "email", 120) || null;
  let deviceLabel = str(fd, "deviceLabel", 80);
  let issueSummary = str(fd, "issueSummary", 300);
  let quotedCents = money(fd, "quoted");

  if (bookingId) {
    const b = await db.booking.findUnique({ where: { id: bookingId }, include: { ticket: true } });
    if (!b) return fail("Booking not found");
    if (b.ticket) redirect(`/admin/tickets/${b.ticket.id}`);
    name = b.name;
    phoneRaw = b.phone;
    email = b.email;
    deviceLabel = b.deviceLabel;
    issueSummary = b.issueSummary;
    quotedCents = b.estimateMin ?? null;
  }
  const phone = normalizePhone(phoneRaw);
  const errors: Record<string, string> = {};
  if (!name) errors.customerName = "Required";
  if (!phone) errors.phone = "Valid US phone needed";
  if (!deviceLabel) errors.deviceLabel = "Required";
  if (Number.isNaN(quotedCents)) errors.quoted = "Bad amount";
  if (Object.keys(errors).length) return fail("Please fix the highlighted fields", errors);

  const number = await nextTicketNumber();
  const ticket = await db.ticket.create({
    data: {
      number,
      customerName: name,
      phone: phone!,
      phoneLast4: phone!.slice(-4),
      email,
      deviceLabel,
      issueSummary: issueSummary || "Diagnostic",
      quotedCents: quotedCents ?? null,
      bookingId: bookingId ?? null,
      events: { create: { status: "received", note: "Ticket created" } },
    },
  });
  if (bookingId) await db.booking.update({ where: { id: bookingId }, data: { status: "checked_in" } });
  redirect(`/admin/tickets/${ticket.id}?created=1`);
}

export async function updateTicket(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = int(fd, "id");
  const status = str(fd, "status", 20) as TicketStatus;
  if (!id || !TICKET_STATUSES.includes(status)) return fail("Pick a status");
  const ticket = await db.ticket.findUnique({ where: { id } });
  if (!ticket) return fail("Ticket not found");
  const quoted = money(fd, "quoted");
  if (Number.isNaN(quoted)) return fail("Bad quoted amount");
  const publicNote = str(fd, "publicNote", 300);
  const changed = status !== ticket.status;

  const updated = await db.ticket.update({
    where: { id },
    data: { status, publicNote, internalNote: str(fd, "internalNote", 2000), quotedCents: quoted },
  });

  const notified: string[] = [];
  if (changed) {
    const msg = ticketStatusMessage({ number: updated.number, customerName: updated.customerName, deviceLabel: updated.deviceLabel, status, publicNote });
    if (bool(fd, "notifyEmail") && updated.email) {
      if (await sendEmail({ to: updated.email, subject: msg.subject, text: msg.text })) notified.push("email");
    }
    if (bool(fd, "notifySms")) {
      if (await getSmsProvider().send(toE164(updated.phone), msg.sms)) notified.push("sms");
    }
    await db.ticketEvent.create({ data: { ticketId: id, status, note: publicNote, notified: notified.join(",") } });
  }
  revalidatePath(`/admin/tickets/${id}`);
  revalidatePath("/admin/tickets");
  return ok(changed ? `Status updated${notified.length ? `, customer notified by ${notified.join(" and ")}` : ""}.` : "Saved");
}

export async function markMessageHandled(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  if (id) await db.contactRequest.update({ where: { id }, data: { handled: bool(fd, "handled") } });
  revalidatePath("/admin/messages");
}
