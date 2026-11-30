"use client";

import { createContext, useActionState, useContext, useEffect, useRef } from "react";
import type { ActionState } from "@/lib/admin-helpers";

const ErrorsCtx = createContext<Record<string, string>>({});

export function AdminForm({
  action,
  children,
  submitLabel = "Save",
  className = "",
  resetOnSuccess = false,
  inline = false,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  submitLabel?: string;
  className?: string;
  resetOnSuccess?: boolean;
  inline?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form ref={ref} action={formAction} className={className}>
      <ErrorsCtx.Provider value={state?.errors ?? {}}>{children}</ErrorsCtx.Provider>
      <div className={`flex flex-wrap items-center gap-3 ${inline ? "" : "mt-4"}`}>
        <button type="submit" className="btn-primary btn-sm" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </button>
        {state && (
          <span role="status" className={`text-sm font-medium ${state.ok ? "text-green-700" : "text-red-700"}`}>
            {state.message}
          </span>
        )}
      </div>
    </form>
  );
}

export function FieldError({ name }: { name: string }) {
  const msg = useContext(ErrorsCtx)[name];
  return msg ? <span className="mt-0.5 block text-xs font-medium text-red-700">{msg}</span> : null;
}

/** Labeled input for admin forms. */
export function AField({
  label,
  name,
  hint,
  className = "",
  ...rest
}: { label: string; name: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = `a-${name}-${rest.form ?? ""}`;
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      <input id={id} name={name} className="input" {...rest} />
      {hint && <span className="mt-0.5 block text-xs text-slate-600">{hint}</span>}
      <FieldError name={name} />
    </div>
  );
}

export function ACheck({ label, name, defaultChecked }: { label: string; name: string; defaultChecked?: boolean }) {
  return (
    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium text-slate-800">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="h-5 w-5 accent-[var(--accent)]" />
      {label}
    </label>
  );
}
