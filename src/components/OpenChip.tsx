"use client";

import { useEffect, useState } from "react";
import { getOpenStatus, openStatusText, type HolidayInput, type HoursRuleInput } from "@/lib/hours";

/**
 * "Open now · Until 7 PM" / "Closed · Opens tomorrow at 11 AM".
 * Computed in the browser so cached pages are never stale. Uses the store
 * timezone, not the visitor's.
 */
export function OpenChip({
  rules,
  holidays,
  tz,
  className = "",
}: {
  rules: HoursRuleInput[];
  holidays: HolidayInput[];
  tz: string;
  className?: string;
}) {
  const [state, setState] = useState<{ open: boolean; text: string } | null>(null);

  useEffect(() => {
    const update = () => {
      const s = getOpenStatus(new Date(), rules, holidays, tz);
      setState({ open: s.isOpen, text: openStatusText(s) });
    };
    update();
    const id = setInterval(update, 60_000);
    return () => clearInterval(id);
  }, [rules, holidays, tz]);

  return (
    <span
      className={`chip min-h-8 ${state ? (state.open ? "bg-green-50 text-green-800 ring-1 ring-green-200" : "bg-slate-100 text-slate-800 ring-1 ring-slate-200") : "bg-slate-50 text-slate-500"} ${className}`}
      aria-live="polite"
    >
      <span
        aria-hidden
        className={`h-2 w-2 rounded-full ${state ? (state.open ? "bg-green-600" : "bg-slate-500") : "bg-slate-300"}`}
      />
      {state ? state.text : "Checking hours…"}
    </span>
  );
}
