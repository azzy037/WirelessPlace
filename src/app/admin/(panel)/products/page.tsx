import Link from "next/link";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/pricing";
import { adjustStock } from "../../actions/products";

export const metadata = { title: "Products" };

export default async function ProductsAdmin() {
  const products = await db.product.findMany({ include: { category: true, _count: { select: { images: true } } }, orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }] });
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Products</h1>
        <Link href="/admin/products/new" className="btn-primary btn-sm ml-auto">Add product</Link>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600"><tr><th className="p-3">Product</th><th className="p-3">Category</th><th className="p-3">Price</th><th className="p-3">Stock</th><th className="p-3">Photos</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {products.map((p) => (
              <tr key={p.id} className={p.isPlaceholder ? "bg-amber-50/60" : ""}>
                <td className="p-3">
                  <Link href={`/admin/products/${p.id}`} className="font-medium text-accent hover:underline">{p.name}</Link>
                  {p.isPlaceholder && <span className="ml-2 rounded bg-amber-200 px-1.5 text-xs font-bold text-amber-950">PLACEHOLDER</span>}
                  {!p.active && <span className="ml-2 text-xs text-slate-500">(hidden)</span>}
                  <span className="block text-xs text-slate-600">{p.compatibleWith}</span>
                </td>
                <td className="p-3">{p.category.name}</td>
                <td className="p-3">{formatMoney(p.priceCents)}</td>
                <td className="p-3">
                  <div className="flex items-center gap-1">
                    <form action={adjustStock}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="delta" value="-1" /><button className="btn-secondary btn-sm h-9 min-h-9 w-9 px-0" aria-label={`Remove one ${p.name}`}>−</button></form>
                    <span className={`w-8 text-center font-semibold ${p.stock === 0 ? "text-red-700" : p.stock <= p.lowStockThreshold ? "text-amber-700" : ""}`}>{p.stock}</span>
                    <form action={adjustStock}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="delta" value="1" /><button className="btn-secondary btn-sm h-9 min-h-9 w-9 px-0" aria-label={`Add one ${p.name}`}>+</button></form>
                  </div>
                </td>
                <td className="p-3">{p._count.images}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
