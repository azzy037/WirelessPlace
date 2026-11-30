"use client";

import Link from "next/link";
import { smsHref, telHref } from "@/config/store";
import type { CatalogModel } from "@/lib/catalog";
import {
  encodeSelections,
  formatEta,
  formatMoney,
  formatPrice,
  formatWarranty,
  quoteMessage,
  readyLabel,
  shopWhileRepairEligible,
  type Estimate,
  type Selection,
} from "@/lib/pricing";
import { BagIcon, ChatIcon, CheckIcon, ClockIcon, GlassIcon, PhoneIcon, ShieldIcon } from "../Icons";

export function ResultCard({
  model,
  estimate,
  selections,
  shopWhileRepairMaxMinutes,
  onReset,
  onEditTiers,
}: {
  model: CatalogModel;
  estimate: Estimate;
  selections: Selection[];
  shopWhileRepairMaxMinutes: number;
  onReset: () => void;
  onEditTiers?: () => void;
}) {
  const bookable = selections.filter((s) => estimate.lines.some((l) => l.issueSlug === s.issueSlug && l.kind !== "unsupported"));
  const bookHref = `/book?model=${model.slug}&issues=${encodeURIComponent(encodeSelections(bookable))}`;
  const sms = smsHref(quoteMessage(model.name, estimate));
  const diagFee = estimate.diagnosticFeeCents;
  const disclaimer =
    diagFee > 0
      ? `Estimate only. Final price confirmed after a diagnostic (${formatMoney(diagFee)}).`
      : "Estimate only. Final price confirmed after a free diagnostic.";

  if (estimate.status === "unsupported_only" || estimate.status === "empty") {
    return (
      <div className="rounded-2xl bg-slate-50 p-5" data-testid="estimate-result">
        <p className="text-lg font-semibold text-slate-900">We don&apos;t list this repair online for the {model.name}.</p>
        <p className="mt-1 text-slate-700">Call or text us. We can often still help, or point you to the right option.</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          <a href={telHref()} className="btn-primary">
            <PhoneIcon className="h-5 w-5" /> Call us
          </a>
          {sms && (
            <a href={sms} className="btn-secondary">
              <ChatIcon className="h-5 w-5" /> Text us
            </a>
          )}
          <Link href={`/contact?device=${encodeURIComponent(model.name)}#quote-form`} className="btn-secondary">
            Ask for a quote
          </Link>
        </div>
        <button type="button" onClick={onReset} className="link mt-4 min-h-11">
          Start over
        </button>
      </div>
    );
  }

  const diagnosticOnly = estimate.status === "diagnostic_only";
  const shopWhile = shopWhileRepairEligible(estimate, shopWhileRepairMaxMinutes);

  return (
    <div data-testid="estimate-result">
      <div className="rounded-2xl border border-slate-200 bg-accent-soft p-5" aria-live="polite">
        <p className="text-sm font-medium text-slate-700">{model.name}</p>
        {diagnosticOnly ? (
          <>
            <p className="mt-1 text-3xl font-bold text-slate-900">{diagFee > 0 ? `${formatMoney(diagFee)} diagnostic` : "Free diagnostic"}</p>
            <p className="mt-1 text-slate-700">This needs a quick look before we can price it. We&apos;ll quote you before doing any work.</p>
          </>
        ) : (
          <>
            <p className="mt-1 text-4xl font-bold tracking-tight text-slate-900" data-testid="estimate-total">
              {formatPrice(estimate.totalMin, estimate.totalMax)}
            </p>
            {estimate.isRange && <p className="text-sm text-slate-700">Range depends on the exact part needed.</p>}
            {estimate.discountMax > 0 && (
              <p className="text-sm font-medium text-green-800">
                Includes {formatPrice(estimate.discountMin, estimate.discountMax)} multi-repair discount
              </p>
            )}
          </>
        )}

        <ul className="mt-4 space-y-2 text-slate-800">
          {!diagnosticOnly && (
            <li className="flex items-center gap-2">
              <ClockIcon className="h-5 w-5 shrink-0 text-accent" />
              <span className="font-semibold">{readyLabel(estimate.etaMinutes)}</span>
              {estimate.needsDiagnostic && <span className="text-slate-600">(plus diagnostic)</span>}
            </li>
          )}
          {estimate.warrantyDays != null && estimate.warrantyDays > 0 && (
            <li className="flex items-center gap-2">
              <ShieldIcon className="h-5 w-5 shrink-0 text-accent" />
              {formatWarranty(estimate.warrantyDays)} on parts and labor
            </li>
          )}
          {estimate.includesFreeGlass && (
            <li className="flex items-center gap-2">
              <GlassIcon className="h-5 w-5 shrink-0 text-accent" />
              <span className="font-semibold">Free tempered glass included</span>
            </li>
          )}
          <li className="flex items-center gap-2">
            <CheckIcon className="h-5 w-5 shrink-0 text-accent" />
            Walk-ins welcome. No appointment needed.
          </li>
        </ul>

        {estimate.lines.length > 1 || estimate.lines.some((l) => l.kind === "priced" && !l.singleTier) ? (
          <table className="mt-4 w-full text-left text-sm">
            <caption className="sr-only">Repair breakdown</caption>
            <thead className="sr-only">
              <tr>
                <th scope="col">Repair</th>
                <th scope="col">Time</th>
                <th scope="col">Price</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 border-t border-slate-200">
              {estimate.lines.map((l) => (
                <tr key={l.issueSlug}>
                  <td className="py-2 pr-2 text-slate-900">
                    {l.issueName}
                    {l.kind === "priced" && !l.singleTier && <span className="text-slate-600"> · {l.tierName}</span>}
                  </td>
                  <td className="whitespace-nowrap py-2 pr-2 text-slate-600">{l.kind === "priced" ? formatEta(l.etaMinutes) : ""}</td>
                  <td className="whitespace-nowrap py-2 text-right font-semibold text-slate-900">
                    {l.kind === "priced" ? formatPrice(l.min, l.max) : l.kind === "diagnostic" ? "Free diagnostic" : "Not offered"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}

        <p className="mt-4 text-sm text-slate-700">{disclaimer}</p>
        {estimate.hasPlaceholderPrices && (
          <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900 ring-1 ring-amber-200">
            Sample pricing, not yet confirmed by the store. Call to confirm.
          </p>
        )}
      </div>

      {shopWhile && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-green-50 p-3 text-green-900 ring-1 ring-green-200">
          <BagIcon className="mt-0.5 h-5 w-5 shrink-0" />
          <span>
            <strong>Repair while you shop.</strong> Drop it off, grab your groceries at Jusgo, and pick it up on the way out.
          </span>
        </p>
      )}

      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <Link href={bookHref} className="btn-primary" data-testid="book-this-repair">
          Book this repair
        </Link>
        <a href={telHref()} className="btn-secondary">
          <PhoneIcon className="h-5 w-5" /> Call us
        </a>
        {sms && (
          <a href={sms} className="btn-secondary">
            <ChatIcon className="h-5 w-5" /> Text us this quote
          </a>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4">
        {onEditTiers && (
          <button type="button" onClick={onEditTiers} className="link min-h-11">
            Change part quality
          </button>
        )}
        <button type="button" onClick={onReset} className="link min-h-11">
          Start over
        </button>
      </div>
    </div>
  );
}
