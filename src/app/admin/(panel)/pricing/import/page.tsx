import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { CSV_COLUMNS } from "@/lib/csv-import";
import { ImportForm } from "./ImportForm";

export const metadata = { title: "Import prices" };

export default async function ImportPage() {
  await requireAdmin("owner");
  return (
    <div className="max-w-4xl space-y-5">
      <Link href="/admin/pricing" className="link text-sm">← Pricing</Link>
      <h1 className="text-2xl font-bold text-slate-900">Import prices from CSV</h1>
      <ol className="list-decimal space-y-1 pl-5 text-slate-800">
        <li><a href="/api/admin/prices/export" className="link">Export the current prices</a> (or download the <a href="/api/admin/prices/template" className="link">template</a>).</li>
        <li>Edit it in Excel or Google Sheets. One row per model + repair + part quality.</li>
        <li>Save as CSV and upload below. You&apos;ll see a report first; nothing changes until you confirm.</li>
      </ol>
      <details className="card p-4 text-sm text-slate-700">
        <summary className="cursor-pointer font-semibold text-slate-900">Column guide</summary>
        <ul className="mt-2 space-y-1">
          <li><code>{CSV_COLUMNS.join(", ")}</code></li>
          <li><strong>device_type</strong>: phone or tablet. <strong>brand</strong>: Apple, Samsung, Google (add others in Devices &amp; issues).</li>
          <li><strong>model</strong>: name as customers see it. New names create new models. <strong>model_slug</strong> optional, keeps URLs stable.</li>
          <li><strong>issue</strong>: e.g. screen-replacement, battery-replacement, charging-port-repair, back-glass-repair, camera-repair, speaker-mic-repair, water-damage-repair.</li>
          <li><strong>tier</strong>: standard, premium or original (blank = standard).</li>
          <li><strong>price</strong> in dollars, OR <strong>price_min</strong> + <strong>price_max</strong> for a range.</li>
          <li><strong>eta_minutes</strong>: 45, 60, 1440 (= next day). <strong>warranty_days</strong>: 90, 180, 365 (blank = tier default).</li>
          <li><strong>free_glass</strong>, <strong>needs_diagnostic</strong>, <strong>available</strong>: yes or no.</li>
        </ul>
      </details>
      <ImportForm />
    </div>
  );
}
