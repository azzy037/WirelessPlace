import type { Metadata, Viewport } from "next";
import "./globals.css";
import { store } from "@/config/store";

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

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const style = {
    "--accent": store.brand.accent,
    "--accent-hover": store.brand.accentHover,
    "--accent-soft": store.brand.accentSoft,
  } as React.CSSProperties;

  return (
    <html lang="en" style={style}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
