import { store } from "@/config/store";
import { openingHoursSpecification, type HoursRuleInput } from "@/lib/hours";

/** Escape "<" so JSON can never close the script tag. */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

/**
 * MobilePhoneStore structured data. Intentionally NO aggregateRating:
 * Google does not allow self-serving review markup for a business's own site.
 */
export function LocalBusinessJsonLd({ rules }: { rules: HoursRuleInput[] }) {
  return (
    <JsonLd
      data={{
        "@context": "https://schema.org",
        "@type": "MobilePhoneStore",
        "@id": `${store.url}/#store`,
        name: store.name,
        alternateName: store.shortName,
        url: store.url,
        telephone: store.phone.e164,
        image: `${store.url}/opengraph-image`,
        logo: `${store.url}${store.brand.logoPath}`,
        priceRange: "$",
        address: {
          "@type": "PostalAddress",
          streetAddress: store.address.street,
          addressLocality: store.address.city,
          addressRegion: store.address.region,
          postalCode: store.address.postalCode,
          addressCountry: store.address.country,
        },
        geo: { "@type": "GeoCoordinates", latitude: store.geo.lat, longitude: store.geo.lng },
        hasMap: store.google.mapsUrl,
        containedInPlace: { "@type": "GroceryStore", name: "Jusgo Supermarket" },
        openingHoursSpecification: openingHoursSpecification(rules),
        sameAs: [store.google.mapsUrl],
      }}
    />
  );
}
