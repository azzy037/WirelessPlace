import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { handlePublicPost } from "@/lib/api";
import { contactSchema, formatPhone } from "@/lib/validation";
import { getSettings } from "@/lib/settings";
import { sendEmail } from "@/lib/notify/email";
import { store } from "@/config/store";

export async function POST(req: Request) {
  const r = await handlePublicPost(req, { bucket: "contact", limit: 5, windowSeconds: 3600, schema: contactSchema });
  if ("response" in r) return r.response;
  const d = r.data;
  await db.contactRequest.create({
    data: { name: d.name, phone: d.phone, email: d.email ?? null, device: d.device, message: d.message },
  });
  const settings = await getSettings();
  if (settings.ownerNotifyEmail) {
    await sendEmail({
      to: settings.ownerNotifyEmail,
      subject: `Quote request${d.device ? `: ${d.device}` : ""}`,
      text: `New message from the website.\n\nName: ${d.name}\nPhone: ${formatPhone(d.phone)}\nEmail: ${d.email ?? "n/a"}\nDevice: ${d.device || "n/a"}\n\n${d.message}\n\nAll messages: ${store.url}/admin/messages`,
    });
  }
  return NextResponse.json({ ok: true });
}
