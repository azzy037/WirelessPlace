import { z } from "zod";

/** US phone -> 10 digits. Accepts "(972) 555-1234", "+1 972 555 1234", etc. */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  const ten = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(ten) ? ten : null;
}

export function formatPhone(ten: string) {
  return ten.length === 10 ? `(${ten.slice(0, 3)}) ${ten.slice(3, 6)}-${ten.slice(6)}` : ten;
}

const clean = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be ${max} characters or fewer`)
    // strip control characters
    .transform((s) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ""));

export const nameField = clean(80).pipe(z.string().min(1, "Please enter your name"));
export const phoneField = z
  .string()
  .trim()
  .max(30)
  .transform((s, ctx) => {
    const p = normalizePhone(s);
    if (!p) {
      ctx.addIssue({ code: "custom", message: "Enter a valid US phone number" });
      return z.NEVER;
    }
    return p;
  });
export const optionalEmail = z
  .string()
  .trim()
  .max(120)
  .optional()
  .transform((s) => (s ? s.toLowerCase() : undefined))
  .pipe(z.email("Enter a valid email").optional());

/** Honeypot: real people never fill this hidden field. */
export const honeypot = z.string().max(0).optional().or(z.literal(""));

export const bookingSchema = z.object({
  name: nameField,
  phone: phoneField,
  email: optionalEmail,
  notes: clean(500).optional().default(""),
  startsAt: z.iso.datetime(),
  modelSlug: z.string().regex(/^[a-z0-9-]{1,80}$/).optional(),
  issues: z.string().max(400).optional().default(""),
  device: clean(80).optional().default(""),
  website: honeypot,
});

export const contactSchema = z.object({
  name: nameField,
  phone: phoneField,
  email: optionalEmail,
  device: clean(80).optional().default(""),
  message: clean(1000).pipe(z.string().min(1, "Tell us what's going on")),
  website: honeypot,
});

export const reservationSchema = z.object({
  name: nameField,
  phone: phoneField,
  email: optionalEmail,
  pickupAt: z.iso.datetime(),
  note: clean(300).optional().default(""),
  items: z
    .array(z.object({ productId: z.number().int().positive(), qty: z.number().int().min(1).max(10) }))
    .min(1, "Your cart is empty")
    .max(30),
  website: honeypot,
});

export const trackSchema = z.object({
  ticket: z
    .string()
    .trim()
    .transform((s) => s.toUpperCase().replace(/^WP-?/, ""))
    .pipe(z.string().regex(/^\d{1,8}$/, "Enter your ticket number, e.g. WP-1042")),
  last4: z.string().trim().regex(/^\d{4}$/, "Enter the last 4 digits of your phone"),
});

/** Field -> first message, for showing errors next to inputs. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
