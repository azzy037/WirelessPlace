"use client";

import Link from "next/link";
import { useActionState } from "react";
import { importPrices } from "@/app/admin/actions/pricing";

export function ImportForm() {
  const [state, action, pending] = useActionState(importPrices, null);
  const report = state?.report;

  if (state?.stage === "done") {
    return (
      <div role="status" className="rounded-xl bg-green-50 p-4 text-green-900 ring-1 ring-green-200">
        <p className="font-semibold">{state.message}</p>
        <p className="mt-1">{report?.updates} updated, {report?.creates} added{report?.newModels.length ? `, ${report.newModels.length} new models` : ""}. The website shows the new prices now.</p>
        <Link href="/admin/pricing" className="link mt-2 inline-block">Back to pricing</Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <form action={action} className="card space-y-4 p-5">
        <div>
          <label htmlFor="file" className="label">Price list CSV</label>
          <input id="file" name="file" type="file" accept=".csv,text/csv" className="block w-full text-sm" required={!state?.csv} />
          <p className="mt-1 text-sm text-slate-600">Save your spreadsheet as CSV. Max 2 MB. Nothing changes until you confirm on the next step.</p>
        </div>
        <button className="btn-primary btn-sm" disabled={pending}>{pending ? "Checking…" : "Check file"}</button>
        {state?.message && state.stage === "idle" && <p role="alert" className="text-sm text-red-700">{state.message}</p>}
      </form>

      {report && (
        <section className="card p-5" aria-labelledby="report-title">
          <h2 id="report-title" className="text-lg font-semibold text-slate-900">Validation report</h2>
          <p className="mt-1 text-slate-700">
            {report.totalRows} rows read · {report.validRows} valid · <span className={report.errors.length ? "font-semibold text-red-700" : ""}>{report.errors.length} errors</span>
          </p>
          {report.errors.length > 0 ? (
            <>
              <p className="mt-2 font-medium text-red-800">Nothing was imported. Fix these rows and upload again:</p>
              <div className="mt-2 max-h-96 overflow-y-auto rounded-lg border border-red-200">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-red-50"><tr><th className="px-3 py-2">Line</th><th className="px-3 py-2">Problem</th></tr></thead>
                  <tbody>
                    {report.errors.map((e, i) => <tr key={i} className="border-t border-red-100"><td className="px-3 py-1.5 font-mono">{e.line || "-"}</td><td className="px-3 py-1.5">{e.message}</td></tr>)}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <form action={action} className="mt-3 space-y-3">
              <input type="hidden" name="apply" value="1" />
              <input type="hidden" name="csv" value={state?.csv ?? ""} />
              <ul className="list-disc pl-5 text-slate-800">
                <li>{report.updates} existing prices will be updated</li>
                <li>{report.creates} new prices will be added</li>
                {report.newModels.length > 0 && <li>{report.newModels.length} new models will be created: {report.newModels.join(", ")}</li>}
              </ul>
              <label className="flex items-start gap-2 text-sm text-slate-800">
                <input type="checkbox" name="removePlaceholders" className="mt-1 h-5 w-5" defaultChecked />
                Also delete any remaining PLACEHOLDER sample prices that aren&apos;t in this file (recommended for your first import)
              </label>
              <button className="btn-primary" disabled={pending}>{pending ? "Importing…" : `Import ${report.validRows} prices`}</button>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
