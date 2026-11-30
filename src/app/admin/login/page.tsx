import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { LoginForm } from "./LoginForm";
import { store } from "@/config/store";

export const metadata: Metadata = { title: "Admin login", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getSessionUser()) redirect("/admin");
  const configured = !!process.env.ADMIN_PASSWORD_HASH && (process.env.SESSION_SECRET?.length ?? 0) >= 32;
  return (
    <main className="flex min-h-dvh items-center justify-center bg-slate-50 p-4">
      <div className="card w-full max-w-sm p-6">
        <h1 className="text-xl font-bold text-slate-900">{store.shortName} admin</h1>
        {configured ? (
          <LoginForm />
        ) : (
          <p className="mt-4 rounded-xl bg-amber-50 p-3 text-amber-900">
            Admin login isn&apos;t configured. Set ADMIN_PASSWORD_HASH and SESSION_SECRET (see README).
          </p>
        )}
      </div>
    </main>
  );
}
