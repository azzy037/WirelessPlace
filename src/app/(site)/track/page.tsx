import type { Metadata } from "next";
import { TrackForm } from "@/components/forms/TrackForm";
import { store, telHref } from "@/config/store";

export const metadata: Metadata = {
  title: "Track Your Repair",
  description: "Check the status of your repair at Wireless Place with your ticket number and the last 4 digits of your phone.",
  alternates: { canonical: "/track" },
};

export default function TrackPage() {
  return (
    <div className="container-page max-w-3xl py-8">
      <h1 className="h1">Track your repair</h1>
      <p className="mt-2 text-slate-700">Enter the ticket number from your receipt (like WP-1042) and the last 4 digits of the phone number you gave us.</p>
      <div className="mt-6"><TrackForm /></div>
      <p className="mt-8 text-slate-700">Questions about your repair? Call <a href={telHref()} className="link">{store.phone.display}</a>.</p>
    </div>
  );
}
