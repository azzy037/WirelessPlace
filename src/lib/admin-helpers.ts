import "server-only";
import { revalidatePath } from "next/cache";
import { parseMoney } from "./csv-import";

export type ActionState = { ok: boolean; message: string; errors?: Record<string, string>; at?: number } | null;

export const ok = (message = "Saved"): ActionState => ({ ok: true, message, at: Date.now() });
export const fail = (message: string, errors?: Record<string, string>): ActionState => ({ ok: false, message, errors, at: Date.now() });

/** Public pages are cached (ISR). Any admin change refreshes all of them. */
export function revalidateSite() {
  revalidatePath("/", "layout");
}

export function str(fd: FormData, key: string, max = 500) {
  return String(fd.get(key) ?? "").trim().slice(0, max);
}
export function bool(fd: FormData, key: string) {
  const v = fd.get(key);
  return v === "on" || v === "true" || v === "1";
}
export function int(fd: FormData, key: string): number | null {
  const s = str(fd, key, 20);
  if (!s) return null;
  return /^-?\d+$/.test(s) ? parseInt(s, 10) : NaN;
}
export function money(fd: FormData, key: string): number | null {
  return parseMoney(str(fd, key, 20));
}

/** Date offset from now (kept out of components so renders stay pure). */
export function hoursFromNow(h: number) {
  return new Date(Date.now() + h * 3600_000);
}
