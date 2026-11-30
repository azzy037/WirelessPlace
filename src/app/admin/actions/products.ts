"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { bool, fail, int, money, ok, revalidateSite, str, type ActionState } from "@/lib/admin-helpers";
import { slugify } from "@/lib/csv-import";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE = 2 * 1024 * 1024;

/** Checks magic bytes so a renamed file can't pose as an image. */
function sniff(buf: Uint8Array): string | null {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
  if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 && buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50) return "image/webp";
  return null;
}

export async function saveProduct(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = int(fd, "id");
  const name = str(fd, "name", 120);
  const priceCents = money(fd, "price");
  const stock = int(fd, "stock");
  const low = int(fd, "lowStockThreshold");
  const categoryId = int(fd, "categoryId");
  const errors: Record<string, string> = {};
  if (!name) errors.name = "Required";
  if (priceCents == null || Number.isNaN(priceCents)) errors.price = "Enter a price like 19.99";
  if (stock == null || Number.isNaN(stock) || stock < 0) errors.stock = "Whole number, 0 or more";
  if (low != null && (Number.isNaN(low) || low < 0)) errors.lowStockThreshold = "Whole number";
  if (!categoryId) errors.categoryId = "Pick a category";
  if (Object.keys(errors).length) return fail("Please fix the highlighted fields", errors);

  const slug = slugify(str(fd, "slug", 100) || name);
  const clash = await db.product.findFirst({ where: { slug, NOT: id ? { id } : undefined } });
  if (clash) return fail(`Another product already uses the URL "${slug}"`, { slug: "Taken" });

  const files = fd.getAll("images").filter((f): f is File => f instanceof File && f.size > 0);
  const images: { data: Uint8Array<ArrayBuffer>; mimeType: string; alt: string }[] = [];
  const totalBytes = files.reduce((n, f) => n + f.size, 0);
  if (totalBytes > 3.5 * 1024 * 1024) return fail("Photos are too large together (max about 3.5 MB per save). Upload fewer at a time.");
  for (const f of files.slice(0, 6)) {
    if (f.size > MAX_IMAGE) return fail(`${f.name} is over 2 MB. Resize it and try again.`);
    const buf = new Uint8Array(await f.arrayBuffer());
    const type = sniff(buf);
    if (!type || !IMAGE_TYPES.includes(type)) return fail(`${f.name} isn't a JPG, PNG or WebP image.`);
    images.push({ data: buf, mimeType: type, alt: name });
  }

  const data = {
    name,
    slug,
    description: str(fd, "description", 2000),
    categoryId: categoryId!,
    priceCents: priceCents!,
    stock: stock!,
    lowStockThreshold: low ?? 3,
    compatibleWith: str(fd, "compatibleWith", 200),
    condition: str(fd, "condition", 40) || null,
    active: bool(fd, "active"),
    isPlaceholder: false,
  };
  let productId = id;
  if (id) await db.product.update({ where: { id }, data });
  else productId = (await db.product.create({ data })).id;
  if (images.length) {
    const count = await db.productImage.count({ where: { productId: productId! } });
    await db.productImage.createMany({ data: images.map((img, i) => ({ ...img, productId: productId!, sortOrder: count + i })) });
  }
  revalidateSite();
  if (!id) redirect(`/admin/products/${productId}?created=1`);
  return ok("Saved");
}

export async function deleteProductImage(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "imageId");
  if (id) await db.productImage.delete({ where: { id } }).catch(() => null);
  revalidateSite();
}

export async function adjustStock(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  const delta = int(fd, "delta");
  if (!id || !delta || Number.isNaN(delta)) return;
  const p = await db.product.findUnique({ where: { id } });
  if (!p) return;
  await db.product.update({ where: { id }, data: { stock: Math.max(0, p.stock + delta), isPlaceholder: false } });
  revalidateSite();
}
