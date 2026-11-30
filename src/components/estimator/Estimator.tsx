"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Catalog, CatalogModel } from "@/lib/catalog";
import {
  computeEstimate,
  decodeSelections,
  encodeSelections,
  formatPrice,
  fromPrice,
  issueAvailability,
  tierOptions,
  formatWarranty,
  type PriceRow,
  type PricingSettings,
} from "@/lib/pricing";
import { ArrowLeftIcon, SearchIcon, SmartphoneIcon, TabletIcon } from "../Icons";
import { ResultCard } from "./ResultCard";

type Step = "type" | "brand" | "model" | "issues" | "tiers" | "result";

export type EstimatorSettings = PricingSettings & { shopWhileRepairMaxMinutes: number };

const STEP_ORDER: Step[] = ["type", "brand", "model", "issues", "tiers", "result"];
const STEP_TITLES: Record<Step, string> = {
  type: "What do you need fixed?",
  brand: "Pick your brand",
  model: "Which model?",
  issues: "What's wrong with it?",
  tiers: "Choose part quality",
  result: "Your estimate",
};

function normalize(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function Estimator({
  catalog,
  settings,
  headingLevel = "h2",
}: {
  catalog: Catalog;
  settings: EstimatorSettings;
  headingLevel?: "h1" | "h2";
}) {
  const [step, setStep] = useState<Step>("type");
  const [typeSlug, setTypeSlug] = useState<string | null>(null);
  const [brandSlug, setBrandSlug] = useState<string | null>(null);
  const [model, setModel] = useState<CatalogModel | null>(null);
  const [rows, setRows] = useState<PriceRow[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [tierChoice, setTierChoice] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const didMount = useRef(false);

  const Heading = headingLevel;

  const brandsForType = useMemo(() => {
    if (!typeSlug) return [];
    const slugs = new Set(catalog.models.filter((m) => m.typeSlug === typeSlug).map((m) => m.brandSlug));
    return catalog.brands.filter((b) => slugs.has(b.slug));
  }, [catalog, typeSlug]);


  const loadPrices = useCallback(async (m: CatalogModel) => {
    setRows(null);
    setLoadError(false);
    try {
      const res = await fetch(`/api/models/${m.slug}/prices`);
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { rows: PriceRow[] };
      setRows(data.rows);
    } catch {
      setLoadError(true);
    }
  }, []);

  // ---- Preselect from URL: ?model=iphone-14&issues=screen-replacement:premium or ?issue=screen-replacement
  // Runs once after hydration: the page is statically cached, so the server can't know the query string.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sels = decodeSelections(params.get("issues") ?? params.get("issue"));
    const modelSlug = params.get("model");
    const m = modelSlug ? catalog.models.find((x) => x.slug === modelSlug) : undefined;
    if (sels.length) {
      setSelected(sels.map((s) => s.issueSlug));
      setTierChoice(Object.fromEntries(sels.filter((s) => s.tierSlug).map((s) => [s.issueSlug, s.tierSlug!])));
    }
    if (m) {
      setTypeSlug(m.typeSlug);
      setBrandSlug(m.brandSlug);
      setModel(m);
      loadPrices(m);
      setStep(sels.length ? "result" : "issues");
    } else {
      const t = params.get("type");
      if (t && catalog.deviceTypes.some((d) => d.slug === t)) chooseType(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Move focus to the step heading when the step changes (not on first render).
  const prevStep = useRef<Step>(step);
  useEffect(() => {
    didMount.current = true;
    if (prevStep.current === step) return;
    prevStep.current = step;
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [step]);

  // Keep shareable, PII-free state in the URL.
  useEffect(() => {
    if (!didMount.current) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("issue");
    if (model) url.searchParams.set("model", model.slug);
    else url.searchParams.delete("model");
    const sels = selected.map((s) => ({ issueSlug: s, tierSlug: tierChoice[s] ?? null }));
    if (sels.length && model) url.searchParams.set("issues", encodeSelections(sels));
    else url.searchParams.delete("issues");
    url.searchParams.delete("type");
    window.history.replaceState(null, "", url.toString());
  }, [model, selected, tierChoice]);

  const issuesForType = useMemo(
    () => catalog.issues.filter((i) => !typeSlug || i.appliesTo.includes(typeSlug)),
    [catalog.issues, typeSlug],
  );

  const tieredIssues = useMemo(() => {
    if (!rows) return [];
    return selected
      .map((slug) => ({ slug, options: tierOptions(rows, slug, catalog.tiers) }))
      .filter((x) => x.options.length > 1);
  }, [rows, selected, catalog.tiers]);

  const estimate = useMemo(() => {
    if (!rows || !typeSlug) return null;
    return computeEstimate({
      deviceTypeSlug: typeSlug,
      issues: catalog.issues,
      tiers: catalog.tiers,
      rows,
      selections: selected.map((s) => ({ issueSlug: s, tierSlug: tierChoice[s] })),
      settings,
    });
  }, [rows, typeSlug, catalog, selected, tierChoice, settings]);

  // No query: models for the chosen type + brand. With a query: search all brands of that type.
  const filteredModels = useMemo(() => {
    const q = normalize(query);
    if (!q) return catalog.models.filter((m) => m.typeSlug === typeSlug && (!brandSlug || m.brandSlug === brandSlug));
    const words = q.split(" ");
    return catalog.models.filter((m) => {
      if (m.typeSlug !== typeSlug) return false;
      const hay = normalize(`${m.name} ${m.aliases} ${m.brandSlug}`);
      return words.every((w) => hay.includes(w));
    });
  }, [catalog.models, typeSlug, brandSlug, query]);

  function back() {
    if (step === "result") setStep(tieredIssues.length ? "tiers" : "issues");
    else if (step === "tiers") setStep("issues");
    else if (step === "issues") setStep("model");
    else if (step === "model") setStep(brandsForType.length > 1 ? "brand" : "type");
    else if (step === "brand") setStep("type");
  }

  function reset() {
    setTypeSlug(null);
    setBrandSlug(null);
    setModel(null);
    setRows(null);
    setSelected([]);
    setTierChoice({});
    setQuery("");
    setStep("type");
  }

  function brandsFor(type: string) {
    const slugs = new Set(catalog.models.filter((m) => m.typeSlug === type).map((m) => m.brandSlug));
    return catalog.brands.filter((b) => slugs.has(b.slug));
  }

  /** Picking a type skips the brand step when there's only one brand (tablets = iPad). */
  function chooseType(type: string) {
    const brands = brandsFor(type);
    setTypeSlug(type);
    setModel(null);
    if (brands.length === 1) {
      setBrandSlug(brands[0].slug);
      setStep("model");
    } else {
      setBrandSlug(null);
      setStep("brand");
    }
  }

  function chooseModel(m: CatalogModel) {
    setModel(m);
    setBrandSlug(m.brandSlug);
    loadPrices(m);
    setStep("issues");
  }

  function toggleIssue(slug: string) {
    setSelected((s) => (s.includes(slug) ? s.filter((x) => x !== slug) : [...s, slug]));
  }

  function continueFromIssues() {
    setStep(tieredIssues.length ? "tiers" : "result");
  }

  // Visible step number skips steps that don't apply.
  const visibleSteps = STEP_ORDER.filter((s) => !(s === "brand" && brandsForType.length === 1) && !(s === "tiers" && tieredIssues.length === 0));
  const stepIndex = Math.max(0, visibleSteps.indexOf(step));
  const contactHref = `/contact?device=${encodeURIComponent(query || model?.name || "")}#quote-form`;

  return (
    <section aria-label="Repair estimator" className="card overflow-hidden shadow-sm">
      <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3 sm:px-6">
        {step !== "type" ? (
          <button type="button" onClick={back} className="btn-ghost btn-sm -ml-2 px-2">
            <ArrowLeftIcon className="h-4 w-4" />
            Back
          </button>
        ) : (
          <span className="text-sm font-semibold text-accent">Instant repair estimate</span>
        )}
        <span className="ml-auto text-sm text-slate-600">
          Step {stepIndex + 1} of {visibleSteps.length}
        </span>
      </div>
      <div className="h-1 bg-slate-100" aria-hidden>
        <div className="h-1 bg-accent transition-all" style={{ width: `${((stepIndex + 1) / visibleSteps.length) * 100}%` }} />
      </div>

      <div className="p-4 sm:p-6">
        <Heading ref={headingRef} tabIndex={-1} className="text-xl font-bold text-slate-900 outline-none focus:outline-none focus-visible:outline-none sm:text-2xl">
          {STEP_TITLES[step]}
        </Heading>
        {model && step !== "type" && step !== "brand" && step !== "model" && (
          <p className="mt-1 text-slate-600">
            {model.name}{" "}
            <button type="button" className="link text-sm" onClick={() => setStep("model")}>
              change
            </button>
          </p>
        )}

        {/* STEP: device type */}
        {step === "type" && (
          <div className="mt-4 grid grid-cols-2 gap-3">
            {catalog.deviceTypes.map((d) => (
              <button
                key={d.slug}
                type="button"
                onClick={() => chooseType(d.slug)}
                className="flex min-h-28 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 bg-white p-4 text-lg font-semibold text-slate-900 hover:border-accent hover:bg-accent-soft"
              >
                {d.slug === "tablet" ? <TabletIcon className="h-9 w-9 text-accent" /> : <SmartphoneIcon className="h-9 w-9 text-accent" />}
                {d.slug === "tablet" ? "iPad / Tablet" : "Phone"}
              </button>
            ))}
          </div>
        )}

        {/* STEP: brand */}
        {step === "brand" && (
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {brandsForType.map((b) => (
              <button
                key={b.slug}
                type="button"
                onClick={() => {
                  setBrandSlug(b.slug);
                  setStep("model");
                }}
                className="min-h-14 rounded-2xl border-2 border-slate-200 bg-white px-4 text-lg font-semibold text-slate-900 hover:border-accent hover:bg-accent-soft"
              >
                {b.slug === "apple" ? (typeSlug === "tablet" ? "iPad" : "iPhone") : b.slug === "google" ? "Google Pixel" : b.name}
              </button>
            ))}
            <Link href={contactHref} className="flex min-h-14 items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 px-4 text-base font-medium text-slate-700 hover:border-accent">
              Other brand
            </Link>
          </div>
        )}

        {/* STEP: model */}
        {step === "model" && (
          <div className="mt-4">
            <label htmlFor="model-search" className="label">
              Search models
            </label>
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
              <input
                id="model-search"
                type="search"
                className="input pl-10"
                placeholder={typeSlug === "tablet" ? "e.g. iPad 10th gen" : "e.g. iPhone 14 Pro, S24, Pixel 8"}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoComplete="off"
              />
            </div>
            <ul className="mt-3 grid max-h-[22rem] gap-2 overflow-y-auto pr-1 sm:grid-cols-2" aria-label="Models, newest first">
              {filteredModels.map((m) => (
                <li key={m.slug}>
                  <button
                    type="button"
                    onClick={() => chooseModel(m)}
                    className="flex min-h-12 w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-4 text-left font-medium text-slate-900 hover:border-accent hover:bg-accent-soft"
                  >
                    {m.name}
                    {m.year && <span className="text-sm font-normal text-slate-500">{m.year}</span>}
                  </button>
                </li>
              ))}
            </ul>
            {filteredModels.length === 0 && <p className="mt-3 text-slate-700">No match for &ldquo;{query}&rdquo;.</p>}
            <p className="mt-4 rounded-xl bg-slate-50 p-3 text-slate-700">
              <strong className="text-slate-900">Don&apos;t see your phone?</strong> We fix many more models than we list.{" "}
              <Link href={contactHref} className="link">
                Ask for a quote
              </Link>
            </p>
          </div>
        )}

        {/* STEP: issues */}
        {step === "issues" && (
          <div className="mt-4">
            {loadError && (
              <p role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-red-800">
                Couldn&apos;t load prices. Check your connection and{" "}
                <button type="button" className="link" onClick={() => model && loadPrices(model)}>
                  try again
                </button>
                .
              </p>
            )}
            <fieldset>
              <legend className="text-slate-600">Select everything that applies. We&apos;ll add it up.</legend>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {issuesForType.map((issue) => {
                  const availability = rows && typeSlug ? issueAvailability(rows, issue, typeSlug) : null;
                  const unsupported = availability === "unsupported";
                  const from = rows && availability === "priced" ? fromPrice(rows, issue.slug) : null;
                  const checked = selected.includes(issue.slug) && !unsupported;
                  return (
                    <label
                      key={issue.slug}
                      className={`flex min-h-16 cursor-pointer items-start gap-3 rounded-xl border-2 p-3 ${
                        unsupported ? "cursor-not-allowed border-slate-200 bg-slate-50 opacity-70" : checked ? "border-accent bg-accent-soft" : "border-slate-200 bg-white hover:border-slate-400"
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent)]"
                        checked={checked}
                        disabled={unsupported}
                        onChange={() => toggleIssue(issue.slug)}
                        name="issues"
                        value={issue.slug}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                          <span className="font-semibold text-slate-900">{issue.label}</span>
                          <span className="text-sm text-slate-700">
                            {!rows && !loadError ? (
                              <span className="inline-block h-4 w-14 animate-pulse rounded bg-slate-200" aria-hidden />
                            ) : unsupported ? (
                              "Not offered for this model"
                            ) : from != null ? (
                              `from ${formatPrice(from, from)}`
                            ) : availability === "diagnostic" ? (
                              "Free diagnostic"
                            ) : null}
                          </span>
                        </span>
                        <span className="block text-sm text-slate-600">{issue.description}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
            <div className="mt-4 flex justify-end">
              <button type="button" className="btn-primary w-full sm:w-auto" disabled={selected.length === 0 || !rows} onClick={continueFromIssues}>
                {selected.length > 1 ? `See estimate for ${selected.length} repairs` : "See my estimate"}
              </button>
            </div>
          </div>
        )}

        {/* STEP: tiers */}
        {step === "tiers" && rows && (
          <div className="mt-4 space-y-6">
            {tieredIssues.map(({ slug, options }) => {
              const issue = catalog.issues.find((i) => i.slug === slug)!;
              const current = tierChoice[slug] ?? options[0].tier.slug;
              return (
                <fieldset key={slug}>
                  <legend className="font-semibold text-slate-900">{issue.name}</legend>
                  <div className="mt-2 grid gap-2 sm:grid-cols-3">
                    {options.map((o) => {
                      const on = current === o.tier.slug;
                      return (
                        <label key={o.tier.slug} className={`flex cursor-pointer flex-col rounded-xl border-2 p-3 ${on ? "border-accent bg-accent-soft" : "border-slate-200 hover:border-slate-400"}`}>
                          <span className="flex items-center gap-2">
                            <input
                              type="radio"
                              className="h-5 w-5 accent-[var(--accent)]"
                              name={`tier-${slug}`}
                              value={o.tier.slug}
                              checked={on}
                              onChange={() => setTierChoice((t) => ({ ...t, [slug]: o.tier.slug }))}
                            />
                            <span className="font-semibold text-slate-900">{o.tier.name}</span>
                            <span className="ml-auto font-bold text-slate-900">{formatPrice(o.min, o.max)}</span>
                          </span>
                          <span className="mt-1 text-sm text-slate-600">{o.tier.description}</span>
                          <span className="mt-1 text-sm font-medium text-slate-800">{formatWarranty(o.warrantyDays)}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              );
            })}
            <div className="flex justify-end">
              <button type="button" className="btn-primary w-full sm:w-auto" onClick={() => setStep("result")}>
                See my estimate
              </button>
            </div>
          </div>
        )}

        {/* STEP: result */}
        {step === "result" && (
          <div className="mt-4">
            {!estimate || !model ? (
              loadError ? (
                <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">
                  Couldn&apos;t load prices.{" "}
                  <button type="button" className="link" onClick={() => model && loadPrices(model)}>
                    Try again
                  </button>
                </p>
              ) : (
                <div className="h-48 animate-pulse rounded-2xl bg-slate-100" aria-label="Loading estimate" />
              )
            ) : (
              <ResultCard
                model={model}
                estimate={estimate}
                selections={selected.map((s) => ({ issueSlug: s, tierSlug: tierChoice[s] ?? (estimate.lines.find((l) => l.issueSlug === s && l.kind === "priced") as { tierSlug?: string } | undefined)?.tierSlug ?? null }))}
                shopWhileRepairMaxMinutes={settings.shopWhileRepairMaxMinutes}
                onReset={reset}
                onEditTiers={tieredIssues.length ? () => setStep("tiers") : undefined}
              />
            )}
          </div>
        )}
      </div>
    </section>
  );
}
