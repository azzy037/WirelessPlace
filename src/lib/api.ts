import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { clientIp, rateLimit } from "./rate-limit";
import { fieldErrors } from "./validation";

export function jsonError(status: number, message: string, errors?: Record<string, string>) {
  return NextResponse.json({ ok: false, message, errors }, { status });
}

/** Reject cross-site form posts (CSRF). Same-origin fetches always send Origin. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * Shared handling for public POST endpoints: origin check, rate limit,
 * JSON parse, zod validation, honeypot. Returns parsed data or a Response.
 */
export async function handlePublicPost<S extends z.ZodType>(
  req: Request,
  opts: { bucket: string; limit: number; windowSeconds: number; schema: S },
): Promise<{ data: z.output<S>; ip: string } | { response: NextResponse }> {
  if (!sameOrigin(req)) return { response: jsonError(403, "Forbidden") };
  const ip = clientIp(req.headers);
  const rl = await rateLimit(opts.bucket, ip, opts.limit, opts.windowSeconds);
  if (!rl.ok) {
    const res = jsonError(429, "Too many requests. Please wait a few minutes or call us.");
    res.headers.set("Retry-After", String(rl.retryAfter));
    return { response: res };
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return { response: jsonError(400, "Invalid request") };
  }
  // Honeypot filled: pretend success so bots learn nothing.
  if (body && typeof body === "object" && "website" in body && (body as { website?: unknown }).website) {
    return { response: NextResponse.json({ ok: true }) };
  }
  const parsed = opts.schema.safeParse(body);
  if (!parsed.success) return { response: jsonError(422, "Please fix the highlighted fields.", fieldErrors(parsed.error)) };
  return { data: parsed.data, ip };
}

export function randomCode(len = 8) {
  // No 0/O/1/I to avoid confusion when read aloud.
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}
