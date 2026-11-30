import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { logoutAction } from "../actions/auth";
import { store } from "@/config/store";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const nav = [
  ["/admin", "Dashboard"],
  ["/admin/tickets", "Tickets"],
  ["/admin/bookings", "Bookings"],
  ["/admin/reservations", "Reservations"],
  ["/admin/messages", "Messages"],
  ["/admin/pricing", "Pricing"],
  ["/admin/catalog", "Devices & issues"],
  ["/admin/products", "Products"],
  ["/admin/reviews", "Reviews"],
  ["/admin/settings", "Settings"],
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  return (
    <div className="min-h-dvh bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-2">
          <Link href="/admin" className="mr-2 font-bold text-slate-900">{store.shortName} admin</Link>
          <nav aria-label="Admin" className="order-3 -mx-1 flex w-full gap-1 overflow-x-auto pb-1 lg:order-none lg:w-auto lg:pb-0">
            {nav.map(([href, label]) => (
              <Link key={href} href={href} className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">{label}</Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 text-sm">
            <Link href="/" className="text-slate-600 hover:underline" target="_blank">View site</Link>
            <span className="text-slate-400" aria-hidden>|</span>
            <span className="text-slate-600">{user.username}</span>
            <form action={logoutAction}>
              <button className="btn-ghost btn-sm">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </div>
  );
}
