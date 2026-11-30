import Image from "next/image";
import Link from "next/link";
import { store, telHref } from "@/config/store";
import { CartLink } from "./CartLink";
import { MenuIcon, PhoneIcon } from "./Icons";

const nav = [
  { href: "/repairs", label: "Repairs & prices" },
  { href: "/estimate", label: "Get estimate" },
  { href: "/shop", label: "Shop" },
  { href: "/book", label: "Book drop-off" },
  { href: "/track", label: "Track repair" },
  { href: "/contact", label: "Find us" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <div className="container-page flex h-16 items-center gap-3">
        <Link href="/" className="flex min-h-11 items-center gap-2 rounded-lg" aria-label={`${store.shortName} home`}>
          <Image src={store.brand.logoPath} alt="" width={36} height={36} priority />
          <span className="text-lg font-bold tracking-tight text-slate-900">{store.shortName}</span>
        </Link>

        <nav aria-label="Main" className="ml-auto hidden items-center gap-1 lg:flex">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-lg px-3 py-2 text-[15px] font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900">
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1 lg:ml-2">
          <a href={telHref()} className="btn-secondary btn-sm hidden sm:inline-flex">
            <PhoneIcon className="h-4 w-4" />
            {store.phone.display}
          </a>
          <CartLink />
          {/* No-JS mobile menu */}
          <details className="group relative lg:hidden">
            <summary className="flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-xl text-slate-800 hover:bg-slate-100 [&::-webkit-details-marker]:hidden" aria-label="Menu">
              <MenuIcon className="h-6 w-6" />
            </summary>
            <nav aria-label="Mobile" className="absolute right-0 top-12 w-60 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg">
              {nav.map((n) => (
                <Link key={n.href} href={n.href} className="flex min-h-11 items-center rounded-lg px-3 text-base font-medium text-slate-800 hover:bg-slate-100">
                  {n.label}
                </Link>
              ))}
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
