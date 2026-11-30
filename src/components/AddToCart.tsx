"use client";

import Link from "next/link";
import { useState } from "react";
import { addToCart, useCart } from "@/lib/cart";

export function AddToCart({ product, maxQty }: { product: { productId: number; slug: string; name: string; priceCents: number }; maxQty: number }) {
  const cart = useCart();
  const inCart = cart.find((i) => i.productId === product.productId)?.qty ?? 0;
  const [added, setAdded] = useState(false);
  const disabled = maxQty <= 0 || inCart >= maxQty;
  return (
    <div className="space-y-2">
      <button
        type="button"
        className="btn-primary w-full sm:w-auto"
        disabled={disabled}
        onClick={() => {
          addToCart(product, 1);
          setAdded(true);
        }}
      >
        {maxQty <= 0 ? "Out of stock" : inCart >= maxQty ? "All available in cart" : "Add to pickup cart"}
      </button>
      <p role="status" className="min-h-6 text-slate-700">
        {added && (
          <>
            Added. <Link href="/cart" className="link">View cart ({inCart})</Link>
          </>
        )}
      </p>
    </div>
  );
}
