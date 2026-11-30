import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { stockLevel } from "@/lib/shop";
import { formatMoney } from "@/lib/pricing";
import { StockBadge } from "@/components/StockBadge";
import { ProductImage } from "@/components/ProductImage";
import { AddToCart } from "@/components/AddToCart";
import { MAX_QTY } from "@/lib/cart-constants";

export const revalidate = 60;

async function load(slug: string) {
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) return null;
  return db.product.findFirst({
    where: { slug, active: true },
    include: { category: true, images: { select: { id: true, alt: true }, orderBy: { sortOrder: "asc" } } },
  });
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await load((await params).slug);
  if (!p) return {};
  return {
    title: p.name,
    description: `${p.name}${p.compatibleWith ? ` for ${p.compatibleWith}` : ""}. ${formatMoney(p.priceCents)} at Wireless Place, Plano. Reserve online, pick up in store.`,
    alternates: { canonical: `/shop/${p.slug}` },
    openGraph: p.images[0] ? { images: [`/api/product-images/${p.images[0].id}`] } : undefined,
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const p = await load((await params).slug);
  if (!p) notFound();
  const level = stockLevel(p.stock, p.lowStockThreshold);
  return (
    <div className="container-page py-8">
      <nav aria-label="Breadcrumb" className="text-sm text-slate-600">
        <Link href="/shop" className="hover:underline">Shop</Link> <span aria-hidden>/</span>{" "}
        <Link href={`/shop?category=${p.category.slug}`} className="hover:underline">{p.category.name}</Link>
      </nav>
      <div className="mt-4 grid gap-8 md:grid-cols-2">
        <div className="space-y-3">
          <div className="card overflow-hidden">
            <ProductImage imageId={p.images[0]?.id} alt={p.images[0]?.alt || p.name} sizes="(min-width: 768px) 50vw, 100vw" priority />
          </div>
          {p.images.length > 1 && (
            <ul className="grid grid-cols-4 gap-2">
              {p.images.slice(1).map((img) => (
                <li key={img.id} className="card overflow-hidden">
                  <ProductImage imageId={img.id} alt={img.alt || p.name} sizes="25vw" />
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h1 className="h1">{p.name}</h1>
          {p.compatibleWith && <p className="mt-1 text-slate-700">Fits: {p.compatibleWith}</p>}
          {p.condition && <p className="mt-1 text-slate-700">Condition: {p.condition}</p>}
          <p className="mt-4 text-3xl font-bold text-slate-900">{formatMoney(p.priceCents)}</p>
          <div className="mt-2"><StockBadge level={level} stock={p.stock} /></div>
          {p.description && <p className="mt-4 whitespace-pre-line text-slate-700">{p.description}</p>}
          <div className="mt-6">
            <AddToCart product={{ productId: p.id, slug: p.slug, name: p.name, priceCents: p.priceCents }} maxQty={Math.min(p.stock, MAX_QTY)} />
          </div>
          <p className="mt-4 text-sm text-slate-600">No online payment. Reserve now, pay when you pick up inside Jusgo Supermarket, Suite 202.</p>
        </div>
      </div>
    </div>
  );
}
