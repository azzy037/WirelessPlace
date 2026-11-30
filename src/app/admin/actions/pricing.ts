"use server";

import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { bool, fail, int, money, ok, revalidateSite, type ActionState } from "@/lib/admin-helpers";
import { validateImport, type ImportReport } from "@/lib/csv-import";
import { getSettings } from "@/lib/settings";

function priceFields(fd: FormData) {
  const price = money(fd, "price");
  const priceMin = money(fd, "priceMin");
  const priceMax = money(fd, "priceMax");
  const etaMinutes = int(fd, "etaMinutes");
  const warrantyDays = int(fd, "warrantyDays");
  const needsDiagnostic = bool(fd, "needsDiagnostic");
  const available = bool(fd, "available");
  const errors: Record<string, string> = {};
  if (Number.isNaN(price)) errors.price = "Bad price";
  if (Number.isNaN(priceMin)) errors.priceMin = "Bad min";
  if (Number.isNaN(priceMax)) errors.priceMax = "Bad max";
  if (etaMinutes == null || Number.isNaN(etaMinutes) || etaMinutes < 0) errors.etaMinutes = "Minutes";
  if (warrantyDays == null || Number.isNaN(warrantyDays) || warrantyDays < 0) errors.warrantyDays = "Days";
  if (price != null && (priceMin != null || priceMax != null)) errors.price = "Price OR range";
  if ((priceMin == null) !== (priceMax == null)) errors.priceMax = "Need min and max";
  if (priceMin != null && priceMax != null && priceMin > priceMax) errors.priceMax = "Max < min";
  if (available && !needsDiagnostic && price == null && priceMin == null) errors.price = "Add a price or tick Diagnostic";
  return {
    errors,
    data: {
      price,
      priceMin,
      priceMax,
      etaMinutes: etaMinutes ?? 60,
      warrantyDays: warrantyDays ?? 90,
      includesFreeGlass: bool(fd, "includesFreeGlass"),
      needsDiagnostic,
      available,
      isPlaceholder: false,
    },
  };
}

export async function updatePrice(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = int(fd, "id");
  if (!id) return fail("Missing row");
  const { errors, data } = priceFields(fd);
  if (Object.keys(errors).length) return fail(Object.values(errors)[0], errors);
  await db.repairPrice.update({ where: { id }, data });
  revalidateSite();
  return ok("Saved");
}

export async function addPrice(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  const modelId = int(fd, "modelId");
  const issueId = int(fd, "issueId");
  const tierId = int(fd, "tierId");
  if (!modelId || !issueId || !tierId) return fail("Pick an issue and tier");
  const { errors, data } = priceFields(fd);
  if (Object.keys(errors).length) return fail(Object.values(errors)[0], errors);
  const exists = await db.repairPrice.findUnique({ where: { modelId_issueId_tierId: { modelId, issueId, tierId } } });
  if (exists) return fail("That issue + tier already has a row. Edit it above.");
  await db.repairPrice.create({ data: { modelId, issueId, tierId, ...data } });
  revalidateSite();
  return ok("Added");
}

export async function deletePrice(fd: FormData) {
  await requireAdmin();
  const id = int(fd, "id");
  if (id) await db.repairPrice.delete({ where: { id } }).catch(() => null);
  revalidateSite();
}

/** Marks every remaining placeholder row as real (owner reviewed them). */
export async function confirmAllPlaceholders() {
  await requireAdmin("owner");
  await db.repairPrice.updateMany({ where: { isPlaceholder: true }, data: { isPlaceholder: false } });
  revalidateSite();
}

async function importContext() {
  const [deviceTypes, brands, issues, tiers, models, settings] = await Promise.all([
    db.deviceType.findMany(),
    db.brand.findMany(),
    db.issue.findMany(),
    db.repairTier.findMany(),
    db.model.findMany(),
    getSettings(),
  ]);
  return { deviceTypes, brands, issues, tiers, models, freeGlassDefault: settings.freeGlassDefault };
}

export type ImportState = {
  stage: "idle" | "report" | "done";
  report?: Pick<ImportReport, "errors" | "totalRows"> & { validRows: number; newModels: string[]; updates: number; creates: number };
  csv?: string;
  removePlaceholders?: boolean;
  message?: string;
} | null;

/** Step 1 (dry run) and step 2 (apply) of CSV import. */
export async function importPrices(_prev: ImportState, fd: FormData): Promise<ImportState> {
  await requireAdmin("owner");
  const apply = fd.get("apply") === "1";
  const removePlaceholders = fd.get("removePlaceholders") === "on";
  let csv = String(fd.get("csv") ?? "");
  const file = fd.get("file");
  if (!apply && file instanceof File && file.size > 0) {
    if (file.size > 2 * 1024 * 1024) return { stage: "idle", message: "File is larger than 2 MB." };
    csv = await file.text();
  }
  if (!csv.trim()) return { stage: "idle", message: "Choose a CSV file first." };

  const ctx = await importContext();
  const report = validateImport(csv, ctx);
  const existingKeys = new Set(
    (await db.repairPrice.findMany({ select: { modelId: true, issueId: true, tierId: true } })).map((r) => `${r.modelId}|${r.issueId}|${r.tierId}`),
  );
  const updates = report.rows.filter((r) => r.modelId && existingKeys.has(`${r.modelId}|${r.issueId}|${r.tierId}`)).length;
  const summary = {
    errors: report.errors.slice(0, 200),
    totalRows: report.totalRows,
    validRows: report.rows.length,
    newModels: report.newModels.map((m) => m.name),
    updates,
    creates: report.rows.length - updates,
  };

  if (!apply || report.errors.length > 0) {
    return { stage: "report", report: summary, csv: report.errors.length ? undefined : csv, removePlaceholders };
  }

  // All or nothing.
  await db.$transaction(async (tx) => {
    const modelIds = new Map<string, number>();
    for (const m of report.newModels) {
      const created = await tx.model.create({ data: { slug: m.slug, name: m.name, brandId: m.brandId, deviceTypeId: m.deviceTypeId, releaseYear: m.releaseYear } });
      modelIds.set(m.key, created.id);
    }
    const touched = new Set<string>();
    for (const r of report.rows) {
      const modelId = r.modelId ?? modelIds.get(r.newModelKey!)!;
      touched.add(`${modelId}|${r.issueId}|${r.tierId}`);
      const data = {
        price: r.price,
        priceMin: r.priceMin,
        priceMax: r.priceMax,
        etaMinutes: r.etaMinutes,
        warrantyDays: r.warrantyDays,
        includesFreeGlass: r.includesFreeGlass,
        needsDiagnostic: r.needsDiagnostic,
        available: r.available,
        isPlaceholder: false,
      };
      await tx.repairPrice.upsert({
        where: { modelId_issueId_tierId: { modelId, issueId: r.issueId, tierId: r.tierId } },
        update: data,
        create: { modelId, issueId: r.issueId, tierId: r.tierId, ...data },
      });
    }
    if (removePlaceholders) {
      const leftovers = await tx.repairPrice.findMany({ where: { isPlaceholder: true }, select: { id: true, modelId: true, issueId: true, tierId: true } });
      const ids = leftovers.filter((r) => !touched.has(`${r.modelId}|${r.issueId}|${r.tierId}`)).map((r) => r.id);
      if (ids.length) await tx.repairPrice.deleteMany({ where: { id: { in: ids } } });
    }
  }, { timeout: 60_000 });

  revalidateSite();
  return { stage: "done", report: summary, message: `Imported ${report.rows.length} prices.` };
}
