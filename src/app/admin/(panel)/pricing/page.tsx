import Link from "next/link";
import { db } from "@/lib/db";
import { sortModels } from "@/lib/catalog";
import { AddPriceForm, PriceGridHeader, PriceRowForm } from "@/components/admin/PriceRowForm";
import { confirmAllPlaceholders } from "../../actions/pricing";

export const metadata = { title: "Pricing" };

export default async function PricingPage({ searchParams }: { searchParams: Promise<{ model?: string; issue?: string }> }) {
  const sp = await searchParams;
  const [models, issues, tiers, placeholderCount] = await Promise.all([
    db.model.findMany({ include: { brand: true } }),
    db.issue.findMany({ orderBy: { sortOrder: "asc" } }),
    db.repairTier.findMany({ orderBy: { sortOrder: "asc" } }),
    db.repairPrice.count({ where: { isPlaceholder: true } }),
  ]);
  const sorted = sortModels(models.map((m) => ({ ...m, year: m.releaseYear })));
  const issueMode = !!sp.issue && !sp.model;
  const model = issueMode ? null : sorted.find((m) => m.slug === sp.model) ?? sorted[0];
  const issue = issueMode ? issues.find((i) => i.slug === sp.issue) : null;

  const rows = (
    await db.repairPrice.findMany({
      where: model ? { modelId: model.id } : { issueId: issue?.id ?? -1 },
      include: { model: true, issue: true, tier: true },
    })
  ).sort((a, b) =>
    model
      ? a.issue.sortOrder - b.issue.sortOrder || a.tier.sortOrder - b.tier.sortOrder
      : (b.model.releaseYear ?? 0) - (a.model.releaseYear ?? 0) || b.model.name.localeCompare(a.model.name) || a.tier.sortOrder - b.tier.sortOrder,
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Pricing</h1>
        <div className="ml-auto flex flex-wrap gap-2">
          <Link href="/admin/pricing/import" className="btn-primary btn-sm">Import CSV</Link>
          <a href="/api/admin/prices/export" className="btn-secondary btn-sm">Export CSV</a>
          <a href="/api/admin/prices/template" className="btn-secondary btn-sm">CSV template</a>
        </div>
      </div>

      {placeholderCount > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
          <p><strong>{placeholderCount} prices are PLACEHOLDER sample data</strong> (highlighted). Customers see &ldquo;Sample pricing&rdquo; on these. Import your real price list, or edit and save each row.</p>
          <form action={confirmAllPlaceholders} className="mt-2">
            <button className="text-sm font-semibold underline">I&apos;ve checked every row. Mark all as real prices.</button>
          </form>
        </div>
      )}

      <div className="flex flex-wrap items-end gap-4">
        <form method="get" className="flex items-end gap-2">
          <div>
            <label htmlFor="model" className="label">Edit by model</label>
            <select id="model" name="model" defaultValue={model?.slug} className="input">
              {sorted.map((m) => <option key={m.id} value={m.slug}>{m.name}{m.active ? "" : " (hidden)"}</option>)}
            </select>
          </div>
          <button className="btn-secondary btn-sm">Show</button>
        </form>
        <form method="get" className="flex items-end gap-2">
          <div>
            <label htmlFor="issue" className="label">…or by repair (all models)</label>
            <select id="issue" name="issue" defaultValue={issue?.slug} className="input">
              {issues.map((i) => <option key={i.id} value={i.slug}>{i.name}</option>)}
            </select>
          </div>
          <button className="btn-secondary btn-sm">Show</button>
        </form>
      </div>

      <section className="card p-4">
        <h2 className="mb-1 text-lg font-semibold text-slate-900">{model ? model.name : issue?.name}</h2>
        <p className="mb-3 text-sm text-slate-600">Use <strong>Price</strong> for a fixed price, or <strong>Min/Max</strong> for a range. Tick <strong>Diagnostic</strong> when there&apos;s no set price. Untick <strong>Offered</strong> to show &ldquo;not offered for this model&rdquo;.</p>
        <PriceGridHeader />
        {rows.length === 0 && <p className="py-4 text-slate-600">No prices yet.</p>}
        {rows.map((r) => (
            <PriceRowForm
              key={r.id}
              row={{
                id: r.id,
                label: model ? r.issue.name : r.model.name,
                sublabel: r.tier.name,
                price: r.price,
                priceMin: r.priceMin,
                priceMax: r.priceMax,
                etaMinutes: r.etaMinutes,
                warrantyDays: r.warrantyDays,
                includesFreeGlass: r.includesFreeGlass,
                needsDiagnostic: r.needsDiagnostic,
                available: r.available,
                isPlaceholder: r.isPlaceholder,
              }}
            />
          ))}
        {model && (
          <div className="mt-4">
            <AddPriceForm modelId={model.id} issues={issues.map((i) => ({ id: i.id, name: i.name }))} tiers={tiers.map((t) => ({ id: t.id, name: t.name }))} />
          </div>
        )}
      </section>
    </div>
  );
}
