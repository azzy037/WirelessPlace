"use client";

import { useActionState } from "react";
import { updatePrice, deletePrice, addPrice } from "@/app/admin/actions/pricing";

export type PriceRowData = {
  id: number;
  label: string;
  sublabel?: string;
  price: number | null;
  priceMin: number | null;
  priceMax: number | null;
  etaMinutes: number;
  warrantyDays: number;
  includesFreeGlass: boolean;
  needsDiagnostic: boolean;
  available: boolean;
  isPlaceholder: boolean;
};

const d = (c: number | null) => (c == null ? "" : (c / 100).toFixed(2).replace(/\.00$/, ""));
const cell = "input min-h-10 px-2 py-1 text-sm";

export const PRICE_GRID = "grid grid-cols-2 items-start gap-2 sm:grid-cols-[minmax(10rem,1.6fr)_repeat(5,minmax(4.5rem,1fr))_auto_auto]";

export function PriceGridHeader() {
  return (
    <div className={`${PRICE_GRID} hidden border-b border-slate-200 pb-2 text-xs font-semibold uppercase tracking-wide text-slate-600 sm:grid`} aria-hidden>
      <span>Repair</span><span>Price $</span><span>Min $</span><span>Max $</span><span>ETA min</span><span>Warranty days</span><span>Flags</span><span />
    </div>
  );
}

function Fields({ row, idp, errors }: { row?: Partial<PriceRowData>; idp: string; errors?: Record<string, string> }) {
  const err = (k: string) => errors?.[k] && <span className="block text-xs text-red-700">{errors[k]}</span>;
  return (
    <>
      <label className="block"><span className="text-xs text-slate-600 sm:sr-only">Price $</span><input name="price" inputMode="decimal" defaultValue={d(row?.price ?? null)} className={cell} aria-label="Price" id={`${idp}-p`} />{err("price")}</label>
      <label className="block"><span className="text-xs text-slate-600 sm:sr-only">Min $</span><input name="priceMin" inputMode="decimal" defaultValue={d(row?.priceMin ?? null)} className={cell} aria-label="Range minimum" />{err("priceMin")}</label>
      <label className="block"><span className="text-xs text-slate-600 sm:sr-only">Max $</span><input name="priceMax" inputMode="decimal" defaultValue={d(row?.priceMax ?? null)} className={cell} aria-label="Range maximum" />{err("priceMax")}</label>
      <label className="block"><span className="text-xs text-slate-600 sm:sr-only">ETA min</span><input name="etaMinutes" inputMode="numeric" defaultValue={row?.etaMinutes ?? 60} className={cell} aria-label="ETA in minutes" />{err("etaMinutes")}</label>
      <label className="block"><span className="text-xs text-slate-600 sm:sr-only">Warranty days</span><input name="warrantyDays" inputMode="numeric" defaultValue={row?.warrantyDays ?? 90} className={cell} aria-label="Warranty days" />{err("warrantyDays")}</label>
      <fieldset className="col-span-2 flex flex-wrap gap-x-3 text-xs sm:col-span-1 sm:flex-col sm:gap-0">
        <legend className="sr-only">Flags</legend>
        <label className="inline-flex min-h-7 items-center gap-1"><input type="checkbox" name="includesFreeGlass" defaultChecked={row?.includesFreeGlass ?? true} /> Free glass</label>
        <label className="inline-flex min-h-7 items-center gap-1"><input type="checkbox" name="needsDiagnostic" defaultChecked={row?.needsDiagnostic ?? false} /> Diagnostic</label>
        <label className="inline-flex min-h-7 items-center gap-1"><input type="checkbox" name="available" defaultChecked={row?.available ?? true} /> Offered</label>
      </fieldset>
    </>
  );
}

export function PriceRowForm({ row }: { row: PriceRowData }) {
  const [state, action, pending] = useActionState(updatePrice, null);
  return (
    <form action={action} className={`${PRICE_GRID} border-b border-slate-100 py-3 ${row.isPlaceholder ? "bg-amber-50/60" : ""}`}>
      <input type="hidden" name="id" value={row.id} />
      <div className="col-span-2 sm:col-span-1">
        <p className="text-sm font-semibold text-slate-900">{row.label}</p>
        {row.sublabel && <p className="text-xs text-slate-600">{row.sublabel}</p>}
        {row.isPlaceholder && <span className="mt-1 inline-block rounded bg-amber-200 px-1.5 text-xs font-bold text-amber-950">PLACEHOLDER</span>}
      </div>
      <Fields row={row} idp={`r${row.id}`} errors={state?.errors} />
      <div className="col-span-2 flex items-center gap-1 sm:col-span-1 sm:flex-col sm:items-stretch">
        <button className="btn-primary btn-sm" disabled={pending}>{pending ? "…" : "Save"}</button>
        <button
          formAction={deletePrice}
          className="btn-ghost btn-sm text-red-700"
          onClick={(e) => {
            if (!confirm(`Delete ${row.label}?`)) e.preventDefault();
          }}
        >
          Delete
        </button>
        {state && <span role="status" className={`text-xs ${state.ok ? "text-green-700" : "text-red-700"}`}>{state.message}</span>}
      </div>
    </form>
  );
}

export function AddPriceForm({ modelId, issues, tiers }: { modelId: number; issues: { id: number; name: string }[]; tiers: { id: number; name: string }[] }) {
  const [state, action, pending] = useActionState(addPrice, null);
  return (
    <form action={action} className={`${PRICE_GRID} rounded-xl bg-slate-50 p-3`}>
      <input type="hidden" name="modelId" value={modelId} />
      <div className="col-span-2 flex flex-col gap-1 sm:col-span-1">
        <label className="text-xs font-semibold text-slate-700" htmlFor="add-issue">Add repair</label>
        <select id="add-issue" name="issueId" className={cell} required>
          <option value="">Issue…</option>
          {issues.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
        </select>
        <select name="tierId" className={cell} aria-label="Tier" required>
          {tiers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </div>
      <Fields idp="add" errors={state?.errors} />
      <div className="col-span-2 sm:col-span-1">
        <button className="btn-primary btn-sm" disabled={pending}>Add</button>
        {state && <span role="status" className={`block text-xs ${state.ok ? "text-green-700" : "text-red-700"}`}>{state.message}</span>}
      </div>
    </form>
  );
}
