import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { AdminForm, AField, ACheck, FieldError } from "@/components/admin/AdminForm";
import { deleteProductImage, saveProduct } from "../../../actions/products";

export const metadata = { title: "Edit product" };

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const { id } = await params;
  const isNew = id === "new";
  const [product, categories] = await Promise.all([
    isNew ? null : db.product.findUnique({ where: { id: Number(id) || 0 }, include: { images: { select: { id: true, alt: true }, orderBy: { sortOrder: "asc" } } } }),
    db.productCategory.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  if (!isNew && !product) notFound();
  const created = (await searchParams).created;
  const p = product;

  return (
    <div className="max-w-3xl space-y-4">
      <Link href="/admin/products" className="link text-sm">← Products</Link>
      <h1 className="text-2xl font-bold text-slate-900">{isNew ? "Add product" : p!.name}</h1>
      {created && <p role="status" className="rounded-xl bg-green-50 p-3 text-green-900">Product created.</p>}
      {p?.isPlaceholder && <p className="rounded-xl bg-amber-50 p-3 text-amber-950">This is a PLACEHOLDER sample product. Edit and save it with real details, or untick &ldquo;Show in shop&rdquo;.</p>}

      <AdminForm action={saveProduct} className="card space-y-4 p-5" submitLabel={isNew ? "Create product" : "Save"}>
        {p && <input type="hidden" name="id" value={p.id} />}
        <div className="grid gap-4 sm:grid-cols-2">
          <AField label="Name" name="name" defaultValue={p?.name} required className="sm:col-span-2" />
          <div>
            <label htmlFor="cat" className="label">Category</label>
            <select id="cat" name="categoryId" defaultValue={p?.categoryId} className="input">
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <FieldError name="categoryId" />
          </div>
          <AField label="Price ($)" name="price" inputMode="decimal" defaultValue={p ? (p.priceCents / 100).toFixed(2) : ""} required />
          <AField label="In stock" name="stock" inputMode="numeric" defaultValue={p?.stock ?? 0} required />
          <AField label="Low-stock warning at" name="lowStockThreshold" inputMode="numeric" defaultValue={p?.lowStockThreshold ?? 3} />
          <AField label="Fits / compatible with" name="compatibleWith" defaultValue={p?.compatibleWith} placeholder="iPhone 15, iPhone 15 Pro" className="sm:col-span-2" />
          <AField label="Condition (refurbished phones)" name="condition" defaultValue={p?.condition ?? ""} placeholder="Excellent, Good…" />
          <AField label="URL slug" name="slug" defaultValue={p?.slug} hint="Blank = from name" />
          <div className="sm:col-span-2">
            <label htmlFor="desc" className="label">Description</label>
            <textarea id="desc" name="description" defaultValue={p?.description} className="input min-h-28" maxLength={2000} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="images" className="label">Add photos</label>
            <input id="images" name="images" type="file" accept="image/jpeg,image/png,image/webp" multiple className="block w-full text-sm" />
            <p className="mt-1 text-xs text-slate-600">JPG, PNG or WebP, up to 2 MB each and about 3.5 MB per save. Photos are resized automatically for visitors.</p>
          </div>
          <ACheck label="Show in shop" name="active" defaultChecked={p?.active ?? true} />
        </div>
      </AdminForm>

      {p && p.images.length > 0 && (
        <section className="card p-5">
          <h2 className="font-semibold">Photos</h2>
          <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
            {p.images.map((img) => (
              <li key={img.id} className="space-y-1">
                <div className="relative aspect-square overflow-hidden rounded-lg border bg-slate-50">
                  <Image src={`/api/product-images/${img.id}`} alt={img.alt} fill sizes="200px" className="object-contain" />
                </div>
                <form action={deleteProductImage}><input type="hidden" name="imageId" value={img.id} /><button className="text-sm text-red-700 hover:underline">Remove</button></form>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
