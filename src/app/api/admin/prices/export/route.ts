import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { toCsv } from "@/lib/csv-import";

export async function GET() {
  if (!(await getSessionUser())) return new Response("Unauthorized", { status: 401 });
  const rows = await db.repairPrice.findMany({
    include: { model: { include: { brand: true, deviceType: true } }, issue: true, tier: true },
    orderBy: [{ model: { brand: { sortOrder: "asc" } } }, { model: { releaseYear: "desc" } }, { model: { name: "asc" } }, { issue: { sortOrder: "asc" } }, { tier: { sortOrder: "asc" } }],
  });
  const csv = toCsv(
    rows.map((r) => ({
      deviceType: r.model.deviceType.slug,
      brand: r.model.brand.name,
      model: r.model.name,
      modelSlug: r.model.slug,
      releaseYear: r.model.releaseYear,
      issue: r.issue.slug,
      tier: r.tier.slug,
      price: r.price,
      priceMin: r.priceMin,
      priceMax: r.priceMax,
      etaMinutes: r.etaMinutes,
      warrantyDays: r.warrantyDays,
      includesFreeGlass: r.includesFreeGlass,
      needsDiagnostic: r.needsDiagnostic,
      available: r.available,
    })),
  );
  const date = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="wireless-place-prices-${date}.csv"`, "Cache-Control": "no-store" },
  });
}
