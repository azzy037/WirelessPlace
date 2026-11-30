export const TICKET_STATUSES = [
  "received",
  "diagnosing",
  "waiting_part",
  "repairing",
  "ready",
  "picked_up",
] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  received: "Received",
  diagnosing: "Diagnosing",
  waiting_part: "Waiting on part",
  repairing: "Repairing",
  ready: "Ready for pickup",
  picked_up: "Picked up",
};

/** The five steps customers see on /track. */
export const TRACK_STEPS: TicketStatus[] = ["received", "diagnosing", "waiting_part", "repairing", "ready"];

export const BOOKING_STATUSES = ["booked", "checked_in", "completed", "cancelled", "no_show"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];
export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  booked: "Booked",
  checked_in: "Checked in",
  completed: "Completed",
  cancelled: "Cancelled",
  no_show: "No-show",
};

export const RESERVATION_STATUSES = ["pending", "ready", "picked_up", "cancelled", "expired"] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];
export const RESERVATION_STATUS_LABELS: Record<ReservationStatus, string> = {
  pending: "Pending",
  ready: "Set aside",
  picked_up: "Picked up",
  cancelled: "Cancelled",
  expired: "Expired",
};

export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function formatTicketNumber(n: number) {
  return `WP-${n}`;
}
