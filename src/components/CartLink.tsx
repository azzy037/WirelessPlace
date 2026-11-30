"use client";

import Link from "next/link";
import { useCartCount } from "@/lib/cart";
import { CartIcon } from "./Icons";

export function CartLink() {
  const count = useCartCount();
  return (
    <Link href="/cart" className="relative inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-800 hover:bg-slate-100" aria-label={count ? `Cart, ${count} item${count === 1 ? "" : "s"}` : "Cart"}>
      <CartIcon className="h-6 w-6" />
      {count > 0 && (
        <span aria-hidden className="absolute -right-0.5 -top-0.5 min-w-5 rounded-full bg-accent px-1 text-center text-xs font-bold leading-5 text-white">
          {count}
        </span>
      )}
    </Link>
  );
}
