import "server-only";
import { db } from "./db";

export type StockLevel = "in" | "low" | "out";

export function stockLevel(stock: number, lowThreshold: number): StockLevel {
  if (stock <= 0) return "out";
  if (stock <= lowThreshold) return "low";
  return "in";
}

export async function getCategoriesWithProducts() {
  const cats = await db.productCategory.findMany({
    orderBy: { sortOrder: "asc" },
    include: { _count: { select: { products: { where: { active: true } } } } },
  });
  return cats.filter((c) => c._count.products > 0);
}

export async function searchProducts(opts: { category?: string; q?: string }) {
  const q = opts.q?.trim().slice(0, 60);
  return db.product.findMany({
    where: {
      active: true,
      ...(opts.category ? { category: { slug: opts.category } } : {}),
      ...(q
        ? { OR: [{ name: { contains: q } }, { compatibleWith: { contains: q } }, { description: { contains: q } }] }
        : {}),
    },
    include: { category: true, images: { select: { id: true, alt: true }, orderBy: { sortOrder: "asc" }, take: 1 } },
    orderBy: [{ stock: "desc" }, { name: "asc" }],
  });
}

/** Pending reservations past pickup + hold window go back on the shelf. */
export async function expireStaleReservations(holdHours: number) {
  const cutoff = new Date(Date.now() - holdHours * 3600_000);
  const stale = await db.reservation.findMany({ where: { status: { in: ["pending", "ready"] }, pickupAt: { lt: cutoff } }, include: { items: true } });
  for (const r of stale) await releaseReservation(r.id, "expired");
  return stale.length;
}

/** Cancel/expire a reservation and restock its items (idempotent). */
export async function releaseReservation(id: number, status: "cancelled" | "expired") {
  await db.$transaction(async (tx) => {
    const r = await tx.reservation.findUnique({ where: { id }, include: { items: true } });
    if (!r || r.status === "cancelled" || r.status === "expired" || r.status === "picked_up") return;
    for (const item of r.items) await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: item.qty } } });
    await tx.reservation.update({ where: { id }, data: { status } });
  });
}
