import { db } from "@/lib/db";
import { sortModels } from "@/lib/catalog";
import { AdminForm, AField, ACheck } from "@/components/admin/AdminForm";
import { saveBrand, saveIssue, saveModel, saveTier } from "../../actions/catalog";

export const metadata = { title: "Devices & issues" };

type ModelRow = { id: number; name: string; slug: string; brandId: number; deviceTypeId: number; releaseYear: number | null; aliases: string; active: boolean };
type Opt = { id: number; name: string };

function ModelFields({ m, brands, types }: { m?: ModelRow; brands: Opt[]; types: Opt[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {m && <input type="hidden" name="id" value={m.id} />}
      <AField label="Name" name="name" defaultValue={m?.name} required className="lg:col-span-2" />
      <AField label="URL slug" name="slug" defaultValue={m?.slug} hint={m ? "Changing breaks old links" : "Leave blank to generate"} />
      <div>
        <label className="label" htmlFor={`b-${m?.id ?? "new"}`}>Brand</label>
        <select id={`b-${m?.id ?? "new"}`} name="brandId" defaultValue={m?.brandId} className="input">{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
      </div>
      <div>
        <label className="label" htmlFor={`t-${m?.id ?? "new"}`}>Type</label>
        <select id={`t-${m?.id ?? "new"}`} name="deviceTypeId" defaultValue={m?.deviceTypeId} className="input">{types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
      </div>
      <AField label="Year" name="releaseYear" inputMode="numeric" defaultValue={m?.releaseYear ?? ""} />
      <AField label="Search aliases" name="aliases" defaultValue={m?.aliases} hint="Comma separated, e.g. A2650, 14pro" className="sm:col-span-2 lg:col-span-4" />
      <div className="flex items-end"><ACheck label="Show on site" name="active" defaultChecked={m?.active ?? true} /></div>
    </div>
  );
}

export default async function CatalogPage() {
  const [models, brands, types, issues, tiers] = await Promise.all([
    db.model.findMany({ include: { brand: true, deviceType: true, _count: { select: { prices: true } } } }),
    db.brand.findMany({ orderBy: { sortOrder: "asc" } }),
    db.deviceType.findMany({ orderBy: { sortOrder: "asc" } }),
    db.issue.findMany({ orderBy: { sortOrder: "asc" } }),
    db.repairTier.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  const sorted = sortModels(models.map((m) => ({ ...m, year: m.releaseYear })));

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-slate-900">Devices &amp; issues</h1>

      <section className="card p-5">
        <h2 className="text-lg font-semibold">Add a model</h2>
        <p className="text-sm text-slate-600">Or add many at once with the CSV import (new model names are created automatically).</p>
        <AdminForm action={saveModel} submitLabel="Add model" resetOnSuccess className="mt-3"><ModelFields brands={brands} types={types} /></AdminForm>
      </section>

      <section className="card p-5">
        <h2 className="text-lg font-semibold">Models ({sorted.length})</h2>
        <div className="mt-2 divide-y divide-slate-100">
          {sorted.map((m) => (
            <details key={m.id} className="py-2">
              <summary className="flex min-h-11 cursor-pointer items-center gap-3">
                <span className="font-medium">{m.name}</span>
                <span className="text-sm text-slate-600">{m.brand.name} · {m.deviceType.name} · {m.releaseYear ?? "?"} · {m._count.prices} prices</span>
                {!m.active && <span className="chip bg-slate-200 text-xs">hidden</span>}
              </summary>
              <AdminForm action={saveModel} className="mt-2 rounded-xl bg-slate-50 p-3"><ModelFields m={m} brands={brands} types={types} /></AdminForm>
            </details>
          ))}
        </div>
      </section>

      <section className="card p-5">
        <h2 className="text-lg font-semibold">Repair issues</h2>
        <div className="mt-2 space-y-3">
          {issues.map((i) => (
            <AdminForm key={i.id} action={saveIssue} className="rounded-xl border border-slate-200 p-3">
              <input type="hidden" name="id" value={i.id} />
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                <AField label="Name" name="name" defaultValue={i.name} />
                <AField label="Picker label" name="label" defaultValue={i.label} />
                <AField label="Description" name="description" defaultValue={i.description} className="lg:col-span-2" />
                <AField label="Order" name="sortOrder" inputMode="numeric" defaultValue={i.sortOrder} />
                <div className="flex flex-col">
                  <ACheck label="Phones" name="applies_phone" defaultChecked={i.appliesTo.includes("phone")} />
                  <ACheck label="Tablets" name="applies_tablet" defaultChecked={i.appliesTo.includes("tablet")} />
                  <ACheck label="Active" name="active" defaultChecked={i.active} />
                </div>
              </div>
              <p className="mt-1 text-xs text-slate-500">Slug: {i.slug}</p>
            </AdminForm>
          ))}
          <details className="rounded-xl border border-dashed border-slate-300 p-3">
            <summary className="cursor-pointer font-medium">Add an issue</summary>
            <AdminForm action={saveIssue} resetOnSuccess className="mt-2">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <AField label="Name" name="name" required />
                <AField label="Picker label" name="label" />
                <AField label="Description" name="description" className="lg:col-span-2" />
                <div className="flex flex-col">
                  <ACheck label="Phones" name="applies_phone" defaultChecked />
                  <ACheck label="Tablets" name="applies_tablet" defaultChecked />
                  <ACheck label="Active" name="active" defaultChecked />
                </div>
              </div>
            </AdminForm>
          </details>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="text-lg font-semibold">Part quality tiers</h2>
        <div className="mt-2 space-y-3">
          {tiers.map((t) => (
            <AdminForm key={t.id} action={saveTier} className="rounded-xl border border-slate-200 p-3">
              <input type="hidden" name="id" value={t.id} />
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <AField label="Name" name="name" defaultValue={t.name} />
                <AField label="One-line explanation" name="description" defaultValue={t.description} className="lg:col-span-2" />
                <AField label="Default warranty (days)" name="defaultWarrantyDays" inputMode="numeric" defaultValue={t.defaultWarrantyDays} />
                <AField label="Order" name="sortOrder" inputMode="numeric" defaultValue={t.sortOrder} />
              </div>
            </AdminForm>
          ))}
        </div>
      </section>

      <section className="card p-5">
        <h2 className="text-lg font-semibold">Brands</h2>
        <p className="text-sm text-slate-600">{brands.map((b) => b.name).join(", ")}</p>
        <AdminForm action={saveBrand} submitLabel="Add brand" resetOnSuccess className="mt-2 max-w-sm"><AField label="New brand" name="name" placeholder="e.g. Motorola" /></AdminForm>
      </section>
    </div>
  );
}
