import "server-only";
import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, SESSION_HOURS, signSession, verifySession, type Role, type SessionUser } from "./session";
import { clientIp, rateLimit, resetRateLimit } from "./rate-limit";

/**
 * Admin users.
 *
 * Today there is one owner account configured by env vars
 * (ADMIN_USERNAME + ADMIN_PASSWORD_HASH). To add staff later:
 *   1. add an AdminUser model (username, passwordHash, role, active),
 *   2. look it up in findUser() below after the env owner,
 *   3. use requireAdmin("owner") on owner-only pages (settings, pricing import).
 * Nothing else needs to change: sessions already carry a role.
 */
type UserRecord = SessionUser & { passwordHash: string };

async function findUser(username: string): Promise<UserRecord | null> {
  const ownerName = process.env.ADMIN_USERNAME || "owner";
  const ownerHash = process.env.ADMIN_PASSWORD_HASH;
  if (ownerHash && username.toLowerCase() === ownerName.toLowerCase()) {
    return { sub: "env-owner", username: ownerName, role: "owner", passwordHash: ownerHash };
  }
  return null;
}

// Compared against when the user doesn't exist, so timing doesn't reveal valid usernames.
const DUMMY_HASH = "$2b$12$434l5A7hHtx/47EjL1sUoOkvAflzovCrK5U5EbboW3A7sEJSv4TDO";

export type LoginResult = { ok: true } | { ok: false; error: string };

export async function login(usernameRaw: string, password: string): Promise<LoginResult> {
  const username = usernameRaw.trim().slice(0, 64);
  const ip = clientIp(await headers());
  const ipLimit = await rateLimit("login-ip", ip, 10, 15 * 60);
  const userLimit = await rateLimit("login-user", username.toLowerCase(), 5, 15 * 60);
  if (!ipLimit.ok || !userLimit.ok) return { ok: false, error: "Too many attempts. Try again in 15 minutes." };

  const user = await findUser(username);
  const valid = await bcrypt.compare(password.slice(0, 200), user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid) return { ok: false, error: "Wrong username or password." };

  await resetRateLimit("login-user", username.toLowerCase());
  const token = await signSession({ sub: user.sub, username: user.username, role: user.role });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
  return { ok: true };
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  return verifySession((await cookies()).get(SESSION_COOKIE)?.value);
}

/** Use at the top of every admin page and server action. */
export async function requireAdmin(role?: Role): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (role === "owner" && user.role !== "owner") redirect("/admin?denied=1");
  return user;
}
