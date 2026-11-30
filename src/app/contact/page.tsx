import type { Metadata } from "next";
import { FindUs } from "@/components/FindUs";
import { ContactForm } from "@/components/forms/ContactForm";
import { getHours, getSettings } from "@/lib/settings";
import { smsHref, store, telHref } from "@/config/store";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Contact & Directions",
  description: "Find Wireless Place inside Jusgo Supermarket, Suite 202, 240 Legacy Dr, Plano, TX 75023. Call (972) 575-8705. Hours, map and directions.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  const [settings, hours] = await Promise.all([getSettings(), getHours()]);
  const sms = smsHref();
  return (
    <div className="container-page py-8">
      <FindUs note={settings.findUsNote} rules={hours.rules} holidays={hours.holidays} headingLevel="h1" id="find" />

      <section aria-labelledby="quote-title" id="quote-form" className="mt-14 grid scroll-mt-20 gap-8 md:grid-cols-2">
        <div>
          <h2 id="quote-title" className="h2">Don&apos;t see your phone? Ask us.</h2>
          <p className="mt-2 text-slate-700">
            We fix far more models than we list online. Tell us what you have and what&apos;s wrong, and we&apos;ll get back to you with a price.
          </p>
          <p className="mt-4 text-slate-700">Faster: call or text us.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <a href={telHref()} className="btn-primary">Call {store.phone.display}</a>
            {sms && <a href={sms} className="btn-secondary">Text us</a>}
          </div>
        </div>
        <div className="card p-5">
          <ContactForm />
        </div>
      </section>
    </div>
  );
}
