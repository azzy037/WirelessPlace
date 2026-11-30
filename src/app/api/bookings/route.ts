import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { handlePublicPost, jsonError, randomCode } from "@/lib/api";
import { bookingSchema } from "@/lib/validation";
import { estimateSummary, getSlotConfig, serverEstimate } from "@/lib/booking";
import { isValidSlot } from "@/lib/slots";
import { getSettings } from "@/lib/settings";
import { sendEmail } from "@/lib/notify/email";
import { bookingConfirmationEmail, ownerNewBookingEmail } from "@/lib/notify/messages";

export async function POST(req: Request) {
  const r = await handlePublicPost(req, { bucket: "booking", limit: 5, windowSeconds: 3600, schema: bookingSchema });
  if ("response" in r) return r.response;
  const d = r.data;

  const startsAt = new Date(d.startsAt);
  const cfg = await getSlotConfig();
  if (!isValidSlot(startsAt, cfg, new Date())) {
    return jsonError(409, "That time is no longer available. Please pick another slot.", { startsAt: "Pick another time" });
  }

  const est = await serverEstimate(d.modelSlug, d.issues);
  if (!est && !d.device) return jsonError(422, "Tell us what device you're bringing.", { device: "Enter your device" });
  const deviceLabel = est ? est.model.name : d.device;
  const { issueSummary, estimateText } = est ? estimateSummary(est.estimate) : { issueSummary: "Not specified", estimateText: "" };

  // Capacity check + insert in one transaction.
  const code = randomCode(8);
  const booking = await db.$transaction(async (tx) => {
    const taken = await tx.booking.count({ where: { startsAt, status: { notIn: ["cancelled"] } } });
    if (taken >= cfg.capacity) return null;
    return tx.booking.create({
      data: {
        code,
        name: d.name,
        phone: d.phone,
        email: d.email ?? null,
        startsAt,
        modelId: est?.model.id ?? null,
        deviceLabel,
        issueSummary,
        estimateJson: est ? JSON.stringify(est.estimate) : "{}",
        estimateMin: est && est.estimate.status === "ok" ? est.estimate.totalMin : null,
        estimateMax: est && est.estimate.status === "ok" ? est.estimate.totalMax : null,
        notes: d.notes,
      },
    });
  });
  if (!booking) return jsonError(409, "That time just filled up. Please pick another slot.", { startsAt: "Pick another time" });

  const info = { name: d.name, code, startsAt, deviceLabel, issueSummary, estimateText };
  const settings = await getSettings();
  await Promise.all([
    d.email ? sendEmail({ to: d.email, ...bookingConfirmationEmail(info) }) : Promise.resolve(false),
    settings.ownerNotifyEmail ? sendEmail({ to: settings.ownerNotifyEmail, ...ownerNewBookingEmail(info) }) : Promise.resolve(false),
  ]);

  return NextResponse.json({ ok: true, code });
}
