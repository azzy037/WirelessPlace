import "server-only";
import { createHash } from "node:crypto";
import { db } from "./db";

/**
 * Fixed-window rate limiter stored in the database, so it works across
 * serverless instances. IPs are hashed (never stored raw).
 */
export async function rateLimit(bucket: string, id: string, limit: number, windowSeconds: number) {
  const key = `${bucket}:${hashId(id)}`;
  const now = new Date();
  const windowStart = new Date(now.getTime() - windowSeconds * 1000);

  const existing = await db.rateLimit.findUnique({ where: { key } });
  if (!existing || existing.windowStart < windowStart) {
    await db.rateLimit.upsert({ where: { key }, update: { count: 1, windowStart: now }, create: { key, count: 1, windowStart: now } });
    if (Math.random() < 0.02) void cleanup();
    return { ok: true as const };
  }
  if (existing.count >= limit) {
    const retryAfter = Math.ceil((existing.windowStart.getTime() + windowSeconds * 1000 - now.getTime()) / 1000);
    return { ok: false as const, retryAfter: Math.max(1, retryAfter) };
  }
  await db.rateLimit.update({ where: { key }, data: { count: { increment: 1 } } });
  return { ok: true as const };
}

export async function resetRateLimit(bucket: string, id: string) {
  await db.rateLimit.deleteMany({ where: { key: `${bucket}:${hashId(id)}` } });
}

function hashId(id: string) {
  return createHash("sha256").update(`${process.env.RATE_LIMIT_SALT ?? ""}:${id}`).digest("hex").slice(0, 32);
}

async function cleanup() {
  try {
    await db.rateLimit.deleteMany({ where: { windowStart: { lt: new Date(Date.now() - 24 * 3600 * 1000) } } });
  } catch {
    /* best effort */
  }
}

export function clientIp(headers: Headers): string {
  const fwd = headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return headers.get("x-real-ip") ?? "unknown";
}
