import type { Metadata, Viewport } from "next";
import "./globals.css";
import { store } from "@/config/store";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { StickyMobileBar } from "@/components/StickyMobileBar";
import { getHours, getSettings, nearbyAreasFrom } from "@/lib/settings";
import { LocalBusinessJsonLd } from "@/components/JsonLd";

export const metadata: Metadata = {
  metadataBase: new URL(store.url),
  title: {
    default: `${store.shortName} | iPhone, iPad & Phone Repair in Plano, TX`,
    template: `%s | ${store.shortName} Plano`,
  },
  description:
    "Affordable, same-day iPhone, iPad, Samsung and Pixel repair inside Jusgo Supermarket in Plano, TX. Get an instant estimate, free diagnostic, free tempered glass with phone repairs.",
  openGraph: {
    type: "website",
    siteName: store.shortName,
    locale: "en_US",
    url: "/",
  },
  twitter: { card: "summary_large_image" },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = {
  themeColor: store.brand.accent,
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [settings, hours] = await Promise.all([getSettings(), getHours()]);
  const style = {
    "--accent": store.brand.accent,
    "--accent-hover": store.brand.accentHover,
    "--accent-soft": store.brand.accentSoft,
  } as React.CSSProperties;

  return (
    <html lang="en" style={style}>
      <body className="min-h-dvh antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow">
          Skip to content
        </a>
        {settings.announcementActive && settings.announcementText && (
          <div role="region" aria-label="Announcement" className="bg-slate-900 px-4 py-2 text-center text-sm font-medium text-white">
            {settings.announcementText}
          </div>
        )}
        <SiteHeader />
        <main id="main">{children}</main>
        <SiteFooter rules={hours.rules} areas={nearbyAreasFrom(settings)} />
        <StickyMobileBar />
        <LocalBusinessJsonLd rules={hours.rules} />
      </body>
    </html>
  );
}
