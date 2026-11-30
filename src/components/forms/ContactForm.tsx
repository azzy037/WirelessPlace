"use client";

import { useEffect, useRef, useState } from "react";
import { Field, Honeypot, TextArea, postJson } from "./Field";

export function ContactForm() {
  const deviceRef = useRef<HTMLInputElement>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  // Prefill device from "Don't see your phone?" links (?device=...).
  useEffect(() => {
    const d = new URLSearchParams(window.location.search).get("device");
    if (d && deviceRef.current && !deviceRef.current.value) deviceRef.current.value = d.slice(0, 80);
  }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    const res = await postJson("/api/contact", {
      name: f.get("name"),
      phone: f.get("phone"),
      email: f.get("email") || undefined,
      device: f.get("device") || "",
      message: f.get("message"),
      website: f.get("website") || "",
    });
    setBusy(false);
    if (res.ok) {
      setSent(true);
      return;
    }
    setErrors(res.data.errors ?? {});
    setMessage(res.data.message ?? "Something went wrong. Please call us.");
  }

  if (sent) {
    return (
      <p role="status" className="rounded-xl bg-green-50 p-4 text-green-900 ring-1 ring-green-200">
        Thanks! We got your message and will call or text you back, usually the same day during store hours.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <Field label="Device" name="device" ref={deviceRef} placeholder="e.g. Motorola Edge 2024" error={errors.device} optional />
      <TextArea label="What's wrong?" name="message" required maxLength={1000} error={errors.message} />
      <Field label="Name" name="name" autoComplete="name" required error={errors.name} />
      <Field label="Mobile phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required error={errors.phone} />
      <Field label="Email" name="email" type="email" autoComplete="email" optional error={errors.email} />
      <Honeypot />
      {message && <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">{message}</p>}
      <button type="submit" className="btn-primary w-full sm:w-auto" disabled={busy}>
        {busy ? "Sending…" : "Send"}
      </button>
    </form>
  );
}
