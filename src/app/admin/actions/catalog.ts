"use server";

import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { bool, fail, int, ok, revalidateSite, str, type ActionState } from "@/lib/admin-helpers";
import { slugify } from "@/lib/csv-import";

export async function saveModel(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = int(fd, "id");
  const name = str(fd, "name", 80);
  const slug = slugify(str(fd, "slug", 80) || name);
  const brandId = int(fd, "brandId");
  const deviceTypeId = int(fd, "deviceTypeId");
  const year = int(fd, "releaseYear");
  if (!name || !slug) return fail("Name is required");
  if (!brandId || !deviceTypeId) return fail("Pick brand and type");
  if (Number.isNaN(year) || (year != null && (year < 2000 || year > 2100))) return fail("Year looks wrong");
  const clash = await db.model.findFirst({ where: { slug, NOT: id ? { id } : undefined } });
  if (clash) return fail(`Slug "${slug}" is already used by ${clash.name}`);
  const data = { name, slug, brandId, deviceTypeId, releaseYear: year, aliases: str(fd, "aliases", 200), active: bool(fd, "active") };
  if (id) await db.model.update({ where: { id }, data });
  else await db.model.create({ data });
  revalidateSite();
  return ok(id ? "Saved" : "Model added. Now add its prices in Pricing.");
}

export async function saveIssue(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = int(fd, "id");
  const name = str(fd, "name", 60);
  if (!name) return fail("Name is required");
  const appliesTo = ["phone", "tablet"].filter((t) => bool(fd, `applies_${t}`)).join(",");
  if (!appliesTo) return fail("Pick at least one device type");
  const data = {
    name,
    label: str(fd, "label", 60) || name,
    description: str(fd, "description", 200),
    appliesTo,
    sortOrder: int(fd, "sortOrder") || 0,
    active: bool(fd, "active"),
  };
  if (id) await db.issue.update({ where: { id }, data });
  else {
    const slug = slugify(str(fd, "slug", 60) || name);
    if (await db.issue.findUnique({ where: { slug } })) return fail("An issue with that slug exists");
    await db.issue.create({ data: { ...data, slug } });
  }
  revalidateSite();
  return ok();
}

export async function saveTier(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = int(fd, "id");
  const name = str(fd, "name", 40);
  const w = int(fd, "defaultWarrantyDays");
  if (!id || !name) return fail("Name is required");
  if (w == null || Number.isNaN(w) || w < 0) return fail("Warranty days must be a number");
  await db.repairTier.update({ where: { id }, data: { name, description: str(fd, "description", 160), defaultWarrantyDays: w, sortOrder: int(fd, "sortOrder") || 0 } });
  revalidateSite();
  return ok();
}

export async function saveBrand(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const name = str(fd, "name", 40);
  if (!name) return fail("Name is required");
  const slug = slugify(name);
  if (await db.brand.findUnique({ where: { slug } })) return fail("Brand exists");
  await db.brand.create({ data: { name, slug, sortOrder: 10 } });
  revalidateSite();
  return ok("Brand added");
}
