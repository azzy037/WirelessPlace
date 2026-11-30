import "server-only";
import { fullAddress, store } from "@/config/store";
import { TICKET_STATUS_LABELS, formatTicketNumber, type TicketStatus } from "../constants";
import { formatTime } from "../hours";
import { zonedParts } from "../tz";

export function formatLocalDateTime(d: Date) {
  const p = zonedParts(d, store.timezone);
  const date = d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: store.timezone });
  return `${date} at ${formatTime(p.minutes)}`;
}

export function bookingConfirmationEmail(b: { name: string; code: string; startsAt: Date; deviceLabel: string; issueSummary: string; estimateText: string }) {
  const first = b.name.split(" ")[0];
  return {
    subject: `Drop-off booked: ${formatLocalDateTime(b.startsAt)} (${b.code})`,
    text: [
      `Hi ${first},`,
      `Your drop-off at ${store.shortName} is booked.`,
      `When: ${formatLocalDateTime(b.startsAt)}\nDevice: ${b.deviceLabel}\nRepair: ${b.issueSummary}${b.estimateText ? `\nEstimate: ${b.estimateText}` : ""}\nConfirmation code: ${b.code}`,
      `Where: Inside Jusgo Supermarket, Suite 202\n${fullAddress}\nDirections: ${store.google.directionsUrl}`,
      `Estimate only. Final price confirmed after a free diagnostic. Please back up your phone if you can and bring your passcode.`,
      `Need to change it? Call or text ${store.phone.display}.`,
      `See you soon,\n${store.shortName}`,
    ].join("\n\n"),
  };
}

export function ownerNewBookingEmail(b: { name: string; code: string; startsAt: Date; deviceLabel: string; issueSummary: string; estimateText: string }) {
  return {
    subject: `New booking ${formatLocalDateTime(b.startsAt)}: ${b.deviceLabel}`,
    text: `New drop-off booking.\n\nWhen: ${formatLocalDateTime(b.startsAt)}\nName: ${b.name}\nDevice: ${b.deviceLabel}\nRepair: ${b.issueSummary}\nEstimate: ${b.estimateText || "n/a"}\nCode: ${b.code}\n\nOpen ${store.url}/admin/bookings for contact details.`,
  };
}

export function ticketStatusMessage(t: { number: number; customerName: string; deviceLabel: string; status: TicketStatus; publicNote: string }) {
  const first = t.customerName.split(" ")[0];
  const label = TICKET_STATUS_LABELS[t.status];
  const ready = t.status === "ready";
  const lines = [
    `Hi ${first}, your ${t.deviceLabel} repair (${formatTicketNumber(t.number)}) is now: ${label}.`,
    ready ? `It's ready for pickup inside Jusgo Supermarket, Suite 202.` : "",
    t.publicNote ? `Note: ${t.publicNote}` : "",
    `Track it: ${store.url}/track`,
    `${store.shortName} ${store.phone.display}`,
  ].filter(Boolean);
  return {
    subject: `${formatTicketNumber(t.number)}: ${label}`,
    text: lines.join("\n\n"),
    sms: lines.join("\n"),
  };
}
