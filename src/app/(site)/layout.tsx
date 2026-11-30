import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { StickyMobileBar } from "@/components/StickyMobileBar";
import { LocalBusinessJsonLd } from "@/components/JsonLd";
import { getHours, getSettings, nearbyAreasFrom } from "@/lib/settings";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [settings, hours] = await Promise.all([getSettings(), getHours()]);
  return (
    <>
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
    </>
  );
}
