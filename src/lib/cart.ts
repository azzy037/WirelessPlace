"use client";

/**
 * Pickup cart kept in localStorage (no account, no payment).
 * Prices shown here are informational; the server re-reads prices and stock
 * when the reservation is submitted.
 */
import { useSyncExternalStore } from "react";

export type CartItem = { productId: number; slug: string; name: string; priceCents: number; qty: number };

const KEY = "wp-cart-v1";
const EVENT = "wp-cart-change";
const EMPTY: CartItem[] = [];
let cache: { raw: string | null; items: CartItem[] } = { raw: null, items: EMPTY };

function read(): CartItem[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === cache.raw) return cache.items;
    const parsed = raw ? JSON.parse(raw) : [];
    const items = Array.isArray(parsed) ? (parsed as CartItem[]).filter((i) => i && typeof i.productId === "number" && i.qty > 0) : EMPTY;
    cache = { raw, items };
    return items;
  } catch {
    return EMPTY;
  }
}

function write(items: CartItem[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    /* storage blocked: cart just won't persist */
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function useCart(): CartItem[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function useCartCount(): number {
  return useCart().reduce((n, i) => n + i.qty, 0);
}

export { MAX_QTY } from "./cart-constants";
import { MAX_QTY } from "./cart-constants";

export function addToCart(item: Omit<CartItem, "qty">, qty = 1) {
  const items = [...read()];
  const existing = items.find((i) => i.productId === item.productId);
  if (existing) existing.qty = Math.min(MAX_QTY, existing.qty + qty);
  else items.push({ ...item, qty: Math.min(MAX_QTY, qty) });
  write(items.map((i) => ({ ...i })));
}

export function setQty(productId: number, qty: number) {
  write(read().map((i) => (i.productId === productId ? { ...i, qty: Math.max(0, Math.min(MAX_QTY, qty)) } : i)).filter((i) => i.qty > 0));
}

export function clearCart() {
  write([]);
}
