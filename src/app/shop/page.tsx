import type { Metadata } from "next";
import Link from "next/link";
import { getCategoriesWithProducts, searchProducts, stockLevel } from "@/lib/shop";
import { formatMoney } from "@/lib/pricing";
import { StockBadge } from "@/components/StockBadge";
import { ProductImage } from "@/components/ProductImage";
import { SearchIcon } from "@/components/Icons";

export const metadata: Metadata = {
  title: "Phone Accessories",
  description: "Cases, screen protectors, chargers, cables and refurbished phones in Plano. Reserve online, pick up and pay in store.",
  alternates: { canonical: "/shop" },
};

export default async function ShopPage({ searchParams }: { searchParams: Promise<{ category?: string; q?: string }> }) {
  const sp = await searchParams;
  const category = sp.category && /^[a-z0-9-]{1,60}$/.test(sp.category) ? sp.category : undefined;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 60) : "";
  const [categories, products] = await Promise.all([getCategoriesWithProducts(), searchProducts({ category, q })]);
  const href = (c?: string) => {
    const p = new URLSearchParams();
    if (c) p.set("category", c);
    if (q) p.set("q", q);
    const s = p.toString();
    return s ? `/shop?${s}` : "/shop";
  };

  return (
    <div className="container-page py-8">
      <h1 className="h1">Accessories</h1>
      <p className="mt-2 text-slate-700">Reserve online, pick up and pay in store. Free tempered glass install with any phone repair.</p>

      <form action="/shop" method="get" role="search" className="mt-6 flex max-w-xl gap-2">
        {category && <input type="hidden" name="category" value={category} />}
        <label htmlFor="shop-q" className="sr-only">Search accessories</label>
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
          <input id="shop-q" name="q" type="search" defaultValue={q} placeholder="Search, e.g. iPhone 15 case" className="input pl-10" />
        </div>
        <button type="submit" className="btn-primary">Search</button>
      </form>

      <nav aria-label="Categories" className="mt-4 flex flex-wrap gap-2">
        <Link href={href()} aria-current={!category ? "page" : undefined} className={`chip min-h-11 ${!category ? "bg-accent text-white" : "bg-slate-100 text-slate-900 hover:bg-slate-200"}`}>
          All
        </Link>
        {categories.map((c) => (
          <Link key={c.slug} href={href(c.slug)} aria-current={category === c.slug ? "page" : undefined} className={`chip min-h-11 ${category === c.slug ? "bg-accent text-white" : "bg-slate-100 text-slate-900 hover:bg-slate-200"}`}>
            {c.name}
          </Link>
        ))}
      </nav>

      {products.length === 0 ? (
        <p className="mt-8 rounded-xl bg-slate-50 p-4 text-slate-700">
          No products found{q ? ` for "${q}"` : ""}. We carry more in store, so give us a call.
        </p>
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {products.map((p, i) => (
            <li key={p.id}>
              <Link href={`/shop/${p.slug}`} className="card flex h-full flex-col overflow-hidden hover:border-accent">
                <ProductImage imageId={p.images[0]?.id} alt={p.images[0]?.alt || p.name} sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw" priority={i < 2} />
                <span className="flex flex-1 flex-col p-3">
                  <span className="font-semibold text-slate-900">{p.name}</span>
                  {p.compatibleWith && <span className="text-sm text-slate-600">{p.compatibleWith}</span>}
                  <span className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
                    <span className="text-lg font-bold text-slate-900">{formatMoney(p.priceCents)}</span>
                    <StockBadge level={stockLevel(p.stock, p.lowStockThreshold)} stock={p.stock} />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
