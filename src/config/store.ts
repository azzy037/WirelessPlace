/**
 * Store configuration: the facts about the business that rarely change.
 *
 * Things the owner changes day to day (prices, ETAs, hours, holidays, fees,
 * banner, "how to find us" note, testimonials) live in the database and are
 * edited at /admin. Everything here is a code-level change.
 */

export const store = {
  name: "Wireless Place iPhone, iPad & Cell Phone Repair",
  shortName: "Wireless Place",
  tagline: "Fast, affordable phone & iPad repair in Plano",

  /** Public site URL (no trailing slash). Override with NEXT_PUBLIC_SITE_URL. */
  url: (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, ""),

  address: {
    locationNote: "Inside Jusgo Supermarket",
    street: "240 Legacy Dr #202",
    suite: "Suite 202",
    plaza: "Central Legacy Plaza",
    city: "Plano",
    region: "TX",
    postalCode: "75023",
    country: "US",
  },

  geo: { lat: 33.0672395, lng: -96.6950021 },

  /** Display format and E.164 format of the store phone. */
  phone: { display: "(972) 575-8705", e164: "+19725758705" },

  /**
   * Number customers can text. Set to null to hide every "Text us" button
   * (for example if the store line is a landline that cannot receive SMS).
   */
  smsNumber: "+19725758705" as string | null,

  timezone: "America/Chicago",

  /** Google Business Profile. Update rating/count by hand from the listing. */
  google: {
    rating: 4.8,
    reviewCount: 828,
    /** Opens the Maps listing (reviews live here). */
    mapsUrl:
      "https://www.google.com/maps/search/?api=1&query=Wireless+Place+iPhone+iPad+Cell+Phone+Repair+240+Legacy+Dr+Plano+TX",
    /** Turn-by-turn directions. */
    directionsUrl:
      "https://www.google.com/maps/dir/?api=1&destination=Jusgo+Supermarket+240+Legacy+Dr+Plano+TX+75023",
    /** Keyless map embed. */
    embedUrl:
      "https://www.google.com/maps?q=Jusgo+Supermarket,+240+Legacy+Dr,+Plano,+TX+75023&z=16&output=embed",
  },

  /**
   * Branding. PLACEHOLDER: swap the logo file and accent color here.
   * Keep the accent dark enough for white text (WCAG AA ≥ 4.5:1).
   */
  brand: {
    logoPath: "/logo-placeholder.svg",
    logoIsPlaceholder: true,
    accent: "#1d4ed8", // blue-700, 6.7:1 on white
    accentHover: "#1e40af", // blue-800
    accentSoft: "#eff6ff", // blue-50 for tinted backgrounds
  },

  /** Default list; owner edits the live list in Admin > Settings. */
  defaultNearbyAreas: ["Plano", "Frisco", "Allen", "McKinney", "Richardson"],
} as const;

export const fullAddress = `${store.address.street}, ${store.address.city}, ${store.address.region} ${store.address.postalCode}`;

export function telHref() {
  return `tel:${store.phone.e164}`;
}

/** sms: link with an optional prefilled body. `?&body=` works on both iOS and Android. */
export function smsHref(body?: string) {
  if (!store.smsNumber) return null;
  return body ? `sms:${store.smsNumber}?&body=${encodeURIComponent(body)}` : `sms:${store.smsNumber}`;
}
