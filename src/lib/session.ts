/**
 * Session token helpers (edge/node safe, no DB). Used by proxy.ts and auth.ts.
 */
import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "wp_admin";
export const SESSION_HOURS = 12;

export type Role = "owner" | "staff";
export type SessionUser = { sub: string; username: string; role: Role };

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set (32+ characters)");
  return new TextEncoder().encode(s);
}

export async function signSession(user: SessionUser) {
  return new SignJWT({ username: user.username, role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HOURS}h`)
    .sign(secret());
}

export async function verifySession(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (!payload.sub || typeof payload.username !== "string") return null;
    const role = payload.role === "owner" || payload.role === "staff" ? payload.role : null;
    if (!role) return null;
    return { sub: payload.sub, username: payload.username, role };
  } catch {
    return null;
  }
}
