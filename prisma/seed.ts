/**
 * ============================================================================
 *  SEED DATA — EVERY PRICE, ETA, WARRANTY AND PRODUCT BELOW IS A PLACEHOLDER.
 * ============================================================================
 *  These numbers exist only so the estimator works on first run. They are NOT
 *  Wireless Place's real prices. Every seeded RepairPrice and Product row is
 *  saved with isPlaceholder = true, and the admin shows a warning until the
 *  owner replaces them (Admin > Pricing > Import CSV, or inline edits).
 *
 *  Safe to re-run: rows the owner has edited (isPlaceholder = false) are never
 *  overwritten. Testimonials are NOT seeded: never invent reviews.
 *
 *  Run:  npm run db:seed
 * ============================================================================
 */
import { PrismaClient } from "@prisma/client";
import { PrismaLibSQL } from "@prisma/adapter-libsql";

const db = process.env.TURSO_DATABASE_URL
  ? new PrismaClient({
      adapter: new PrismaLibSQL({ url: process.env.TURSO_DATABASE_URL, authToken: process.env.TURSO_AUTH_TOKEN }),
    })
  : new PrismaClient();

const usd = (dollars: number) => Math.round(dollars * 100);

// ---------- Catalog ----------

const deviceTypes = [
  { slug: "phone", name: "Phone", sortOrder: 0 },
  { slug: "tablet", name: "Tablet", sortOrder: 1 },
];

const brands = [
  { slug: "apple", name: "Apple", sortOrder: 0 },
  { slug: "samsung", name: "Samsung", sortOrder: 1 },
  { slug: "google", name: "Google", sortOrder: 2 },
];

const tiers = [
  {
    slug: "standard",
    name: "Standard",
    description: "Quality aftermarket part. Our lowest price.",
    defaultWarrantyDays: 90,
    sortOrder: 0,
  },
  {
    slug: "premium",
    name: "Premium",
    description: "Higher-grade part with brighter display and better touch feel.",
    defaultWarrantyDays: 180,
    sortOrder: 1,
  },
  {
    slug: "original",
    name: "Original",
    description: "Genuine manufacturer-quality part. Closest to factory.",
    defaultWarrantyDays: 365,
    sortOrder: 2,
  },
];

const issues = [
  { slug: "screen-replacement", name: "Screen replacement", label: "Cracked or broken screen", description: "Cracked glass, lines, black spots, or touch not working.", appliesTo: "phone,tablet" },
  { slug: "battery-replacement", name: "Battery replacement", label: "Battery drains fast", description: "Dies quickly, shuts off, swollen, or low battery health.", appliesTo: "phone,tablet" },
  { slug: "charging-port-repair", name: "Charging port repair", label: "Won't charge", description: "Loose cable, slow or no charging.", appliesTo: "phone,tablet" },
  { slug: "back-glass-repair", name: "Back glass repair", label: "Cracked back glass", description: "Shattered glass on the back of the phone.", appliesTo: "phone" },
  { slug: "camera-repair", name: "Camera repair", label: "Camera problem", description: "Blurry, cracked lens, black screen, or shaking camera.", appliesTo: "phone,tablet" },
  { slug: "speaker-mic-repair", name: "Speaker / mic repair", label: "Speaker or mic problem", description: "Can't hear calls, muffled sound, or people can't hear you.", appliesTo: "phone,tablet" },
  { slug: "water-damage-repair", name: "Water damage repair", label: "Water damage", description: "Dropped in water or liquid spill. Bring it in fast.", appliesTo: "phone,tablet" },
  { slug: "other-repair", name: "Other repair", label: "Something else", description: "Buttons, Face ID, software, data, or not sure.", appliesTo: "phone,tablet" },
];

type SeedModel = {
  slug: string;
  name: string;
  brand: string;
  type: "phone" | "tablet";
  year: number;
  aliases?: string;
  /** PLACEHOLDER pricing band: standard screen price in dollars. */
  screen: number;
  /** Which screen tiers exist for this model. */
  screenTiers: ("standard" | "premium" | "original")[];
  /** Back glass: "laser" (glued, slow), "panel" (removable back, fast), or "none". */
  back?: "laser" | "panel" | "none";
};

// PLACEHOLDER PRICES. Replace via CSV import.
const models: SeedModel[] = [
  // iPhone, newest first
  { slug: "iphone-17-pro-max", name: "iPhone 17 Pro Max", brand: "apple", type: "phone", year: 2025, screen: 279, screenTiers: ["standard", "premium", "original"], back: "panel" },
  { slug: "iphone-17-pro", name: "iPhone 17 Pro", brand: "apple", type: "phone", year: 2025, screen: 259, screenTiers: ["standard", "premium", "original"], back: "panel" },
  { slug: "iphone-17", name: "iPhone 17", brand: "apple", type: "phone", year: 2025, screen: 219, screenTiers: ["standard", "premium", "original"], back: "panel" },
  { slug: "iphone-16-pro-max", name: "iPhone 16 Pro Max", brand: "apple", type: "phone", year: 2024, screen: 239, screenTiers: ["standard", "premium", "original"], back: "panel" },
  { slug: "iphone-16-pro", name: "iPhone 16 Pro", brand: "apple", type: "phone", year: 2024, screen: 219, screenTiers: ["standard", "premium", "original"], back: "panel" },
  { slug: "iphone-16", name: "iPhone 16", brand: "apple", type: "phone", year: 2024, screen: 179, screenTiers: ["standard", "premium", "original"], back: "panel" },
  { slug: "iphone-15-pro", name: "iPhone 15 Pro", brand: "apple", type: "phone", year: 2023, screen: 189, screenTiers: ["standard", "premium", "original"], back: "panel" },
  { slug: "iphone-15", name: "iPhone 15", brand: "apple", type: "phone", year: 2023, screen: 149, screenTiers: ["standard", "premium", "original"], back: "panel" },
  { slug: "iphone-14", name: "iPhone 14", brand: "apple", type: "phone", year: 2022, screen: 129, screenTiers: ["standard", "premium", "original"], back: "panel" },
  { slug: "iphone-13", name: "iPhone 13", brand: "apple", type: "phone", year: 2021, screen: 109, screenTiers: ["standard", "premium", "original"], back: "laser" },
  { slug: "iphone-12", name: "iPhone 12", brand: "apple", type: "phone", year: 2020, aliases: "12 pro", screen: 89, screenTiers: ["standard", "premium", "original"], back: "laser" },
  { slug: "iphone-11", name: "iPhone 11", brand: "apple", type: "phone", year: 2019, screen: 69, screenTiers: ["standard", "premium"], back: "laser" },
  { slug: "iphone-xr", name: "iPhone XR", brand: "apple", type: "phone", year: 2018, aliases: "10r, x r", screen: 59, screenTiers: ["standard", "premium"], back: "laser" },
  { slug: "iphone-8", name: "iPhone 8", brand: "apple", type: "phone", year: 2017, aliases: "se 2020, se 2022", screen: 49, screenTiers: ["standard", "premium"], back: "laser" },
  { slug: "iphone-6", name: "iPhone 6", brand: "apple", type: "phone", year: 2014, aliases: "6s, 6 plus", screen: 39, screenTiers: ["standard"], back: "none" },
  // iPad
  { slug: "ipad-11th-gen", name: "iPad (11th gen, A16)", brand: "apple", type: "tablet", year: 2025, aliases: "ipad a16, ipad 11", screen: 169, screenTiers: ["standard", "premium"] },
  { slug: "ipad-pro-11-m4", name: "iPad Pro 11-inch (M4)", brand: "apple", type: "tablet", year: 2024, aliases: "ipad pro 2024", screen: 449, screenTiers: ["standard", "original"] },
  { slug: "ipad-air-11-m2", name: "iPad Air 11-inch (M2)", brand: "apple", type: "tablet", year: 2024, aliases: "ipad air 6", screen: 279, screenTiers: ["standard", "premium"] },
  { slug: "ipad-10th-gen", name: "iPad (10th gen)", brand: "apple", type: "tablet", year: 2022, aliases: "ipad 10", screen: 149, screenTiers: ["standard", "premium"] },
  { slug: "ipad-9th-gen", name: "iPad (9th gen)", brand: "apple", type: "tablet", year: 2021, aliases: "ipad 9", screen: 99, screenTiers: ["standard", "premium"] },
  // Samsung
  { slug: "galaxy-s25-ultra", name: "Galaxy S25 Ultra", brand: "samsung", type: "phone", year: 2025, aliases: "s25u", screen: 299, screenTiers: ["standard", "original"], back: "panel" },
  { slug: "galaxy-s25", name: "Galaxy S25", brand: "samsung", type: "phone", year: 2025, screen: 199, screenTiers: ["standard", "original"], back: "panel" },
  { slug: "galaxy-s24-ultra", name: "Galaxy S24 Ultra", brand: "samsung", type: "phone", year: 2024, aliases: "s24u", screen: 269, screenTiers: ["standard", "original"], back: "panel" },
  { slug: "galaxy-s23", name: "Galaxy S23", brand: "samsung", type: "phone", year: 2023, screen: 169, screenTiers: ["standard", "original"], back: "panel" },
  { slug: "galaxy-a16", name: "Galaxy A16 5G", brand: "samsung", type: "phone", year: 2024, aliases: "a16", screen: 89, screenTiers: ["standard"], back: "none" },
  // Google Pixel
  { slug: "pixel-10-pro", name: "Pixel 10 Pro", brand: "google", type: "phone", year: 2025, screen: 249, screenTiers: ["standard", "original"], back: "panel" },
  { slug: "pixel-9", name: "Pixel 9", brand: "google", type: "phone", year: 2024, screen: 169, screenTiers: ["standard", "original"], back: "panel" },
  { slug: "pixel-8", name: "Pixel 8", brand: "google", type: "phone", year: 2023, screen: 139, screenTiers: ["standard", "original"], back: "panel" },
  { slug: "pixel-7a", name: "Pixel 7a", brand: "google", type: "phone", year: 2023, screen: 109, screenTiers: ["standard"], back: "none" },
];

type PriceSeed = {
  issue: string;
  tier: string;
  price?: number;
  priceMin?: number;
  priceMax?: number;
  etaMinutes: number;
  warrantyDays: number;
  includesFreeGlass: boolean;
  needsDiagnostic?: boolean;
  available?: boolean;
};

const tierWarranty: Record<string, number> = { standard: 90, premium: 180, original: 365 };
const round9 = (n: number) => Math.max(29, Math.round(n / 10) * 10 - 1); // e.g. 87 -> 89

/** PLACEHOLDER price formula. Only for first-run demo data. */
function pricesFor(m: SeedModel): PriceSeed[] {
  const phone = m.type === "phone";
  const glass = phone; // Default: free tempered glass on phone repairs.
  const out: PriceSeed[] = [];
  const tierMult: Record<string, number> = { standard: 1, premium: 1.3, original: 1.65 };
  const screenEta = phone ? (m.brand === "apple" ? 45 : 90) : 1440;

  for (const t of m.screenTiers) {
    out.push({ issue: "screen-replacement", tier: t, price: round9(m.screen * tierMult[t]), etaMinutes: screenEta, warrantyDays: tierWarranty[t], includesFreeGlass: glass });
  }
  const battery = round9(Math.min(119, 49 + m.screen * 0.15));
  out.push({ issue: "battery-replacement", tier: "standard", price: battery, etaMinutes: phone ? 30 : 180, warrantyDays: 180, includesFreeGlass: glass });
  if (m.year >= 2019) {
    out.push({ issue: "battery-replacement", tier: "original", price: round9(battery * 1.4), etaMinutes: phone ? 30 : 180, warrantyDays: 365, includesFreeGlass: glass });
  }
  out.push({ issue: "charging-port-repair", tier: "standard", price: round9(59 + m.screen * 0.12), etaMinutes: phone ? 60 : 240, warrantyDays: 90, includesFreeGlass: glass });

  if (phone) {
    if (m.back === "none") {
      out.push({ issue: "back-glass-repair", tier: "standard", etaMinutes: 0, warrantyDays: 0, includesFreeGlass: false, available: false });
    } else if (m.back === "panel") {
      out.push({ issue: "back-glass-repair", tier: "standard", price: round9(79 + m.screen * 0.3), etaMinutes: 60, warrantyDays: 90, includesFreeGlass: glass });
    } else {
      out.push({ issue: "back-glass-repair", tier: "standard", price: round9(59 + m.screen * 0.3), etaMinutes: 180, warrantyDays: 90, includesFreeGlass: glass });
    }
  }
  // Camera has variables (front vs rear, lens only vs module): range.
  out.push({ issue: "camera-repair", tier: "standard", priceMin: round9(39 + m.screen * 0.1), priceMax: round9(79 + m.screen * 0.4), etaMinutes: 60, warrantyDays: 90, includesFreeGlass: glass });
  out.push({ issue: "speaker-mic-repair", tier: "standard", price: round9(49 + m.screen * 0.1), etaMinutes: 60, warrantyDays: 90, includesFreeGlass: glass });
  // Water damage: no fixed price.
  out.push({ issue: "water-damage-repair", tier: "standard", needsDiagnostic: true, etaMinutes: 1440, warrantyDays: 0, includesFreeGlass: false });
  // "Other repair" deliberately has no rows: the estimator falls back to a free diagnostic.
  return out;
}

const categories = [
  { slug: "cases", name: "Cases", sortOrder: 0 },
  { slug: "screen-protectors", name: "Screen protectors", sortOrder: 1 },
  { slug: "chargers", name: "Chargers", sortOrder: 2 },
  { slug: "cables", name: "Cables", sortOrder: 3 },
  { slug: "refurbished-phones", name: "Refurbished phones", sortOrder: 4 },
];

// PLACEHOLDER products. Owner replaces in Admin > Products.
const products = [
  { slug: "clear-magsafe-case-iphone-16", name: "Clear MagSafe case", category: "cases", price: 19.99, stock: 12, compatibleWith: "iPhone 16", description: "Slim clear case with built-in magnets for MagSafe chargers." },
  { slug: "rugged-case-iphone-15", name: "Rugged shockproof case", category: "cases", price: 24.99, stock: 2, compatibleWith: "iPhone 15, iPhone 15 Pro", description: "Dual-layer drop protection with raised edges for screen and camera." },
  { slug: "slim-case-galaxy-s25", name: "Slim case", category: "cases", price: 17.99, stock: 0, compatibleWith: "Galaxy S25", description: "Lightweight matte case with grip texture." },
  { slug: "tempered-glass-iphone", name: "Tempered glass screen protector", category: "screen-protectors", price: 9.99, stock: 40, compatibleWith: "Most iPhone models", description: "9H tempered glass, installed free in store." },
  { slug: "privacy-glass-iphone", name: "Privacy screen protector", category: "screen-protectors", price: 14.99, stock: 8, compatibleWith: "iPhone 13 to iPhone 17", description: "Darkens the screen from the side so neighbors can't read it." },
  { slug: "usb-c-20w-charger", name: "20W USB-C fast charger", category: "chargers", price: 19.99, stock: 15, compatibleWith: "iPhone, iPad, Android", description: "Compact wall charger with USB-C Power Delivery." },
  { slug: "usb-c-to-lightning-cable", name: "USB-C to Lightning cable (6 ft)", category: "cables", price: 12.99, stock: 3, compatibleWith: "iPhone 5 to iPhone 14, older iPads", description: "Braided, reinforced ends." },
  { slug: "usb-c-cable-6ft", name: "USB-C to USB-C cable (6 ft)", category: "cables", price: 11.99, stock: 25, compatibleWith: "iPhone 15 and newer, iPad, Android", description: "Braided 60W cable." },
];

async function main() {
  console.log("Seeding (all prices are PLACEHOLDERS)...");

  for (const d of deviceTypes) await db.deviceType.upsert({ where: { slug: d.slug }, update: {}, create: d });
  for (const b of brands) await db.brand.upsert({ where: { slug: b.slug }, update: {}, create: b });
  for (const t of tiers) await db.repairTier.upsert({ where: { slug: t.slug }, update: {}, create: t });
  for (const [i, issue] of issues.entries())
    await db.issue.upsert({ where: { slug: issue.slug }, update: {}, create: { ...issue, sortOrder: i } });

  const typeIds = Object.fromEntries((await db.deviceType.findMany()).map((d) => [d.slug, d.id]));
  const brandIds = Object.fromEntries((await db.brand.findMany()).map((b) => [b.slug, b.id]));
  const tierIds = Object.fromEntries((await db.repairTier.findMany()).map((t) => [t.slug, t.id]));
  const issueIds = Object.fromEntries((await db.issue.findMany()).map((i) => [i.slug, i.id]));

  let created = 0;
  let skipped = 0;
  for (const m of models) {
    const model = await db.model.upsert({
      where: { slug: m.slug },
      update: {},
      create: { slug: m.slug, name: m.name, brandId: brandIds[m.brand], deviceTypeId: typeIds[m.type], releaseYear: m.year, aliases: m.aliases ?? "" },
    });
    for (const p of pricesFor(m)) {
      const key = { modelId: model.id, issueId: issueIds[p.issue], tierId: tierIds[p.tier] };
      const existing = await db.repairPrice.findUnique({ where: { modelId_issueId_tierId: key } });
      if (existing && !existing.isPlaceholder) {
        skipped++;
        continue; // owner-edited row: never overwrite
      }
      const data = {
        price: p.price != null ? usd(p.price) : null,
        priceMin: p.priceMin != null ? usd(p.priceMin) : null,
        priceMax: p.priceMax != null ? usd(p.priceMax) : null,
        etaMinutes: p.etaMinutes,
        warrantyDays: p.warrantyDays,
        includesFreeGlass: p.includesFreeGlass,
        needsDiagnostic: p.needsDiagnostic ?? false,
        available: p.available ?? true,
        isPlaceholder: true,
      };
      await db.repairPrice.upsert({ where: { modelId_issueId_tierId: key }, update: data, create: { ...key, ...data } });
      created++;
    }
  }

  for (const c of categories) await db.productCategory.upsert({ where: { slug: c.slug }, update: {}, create: c });
  const catIds = Object.fromEntries((await db.productCategory.findMany()).map((c) => [c.slug, c.id]));
  for (const p of products) {
    await db.product.upsert({
      where: { slug: p.slug },
      update: {},
      create: {
        slug: p.slug,
        name: p.name,
        description: p.description,
        categoryId: catIds[p.category],
        priceCents: usd(p.price),
        stock: p.stock,
        compatibleWith: p.compatibleWith,
        isPlaceholder: true,
      },
    });
  }

  // Store hours (real, from the Google listing). Minutes after local midnight.
  const H = (h: number) => h * 60;
  const hours = [
    { dayOfWeek: 0, openMinutes: H(12), closeMinutes: H(17) },
    { dayOfWeek: 1, openMinutes: H(11), closeMinutes: H(19) },
    { dayOfWeek: 2, openMinutes: H(11), closeMinutes: H(19) },
    { dayOfWeek: 3, openMinutes: H(11), closeMinutes: H(19) },
    { dayOfWeek: 4, openMinutes: H(11), closeMinutes: H(19) },
    { dayOfWeek: 5, openMinutes: H(11), closeMinutes: H(19) },
    { dayOfWeek: 6, openMinutes: H(12), closeMinutes: H(19) },
  ];
  for (const h of hours) await db.hoursRule.upsert({ where: { dayOfWeek: h.dayOfWeek }, update: {}, create: h });

  await db.storeSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      diagnosticFeeCents: 0, // free diagnostic
      multiRepairDiscountType: "none",
      multiRepairDiscountValue: 0,
      freeGlassDefault: true,
      // PLACEHOLDER: owner replaces with real entrance / parking directions.
      findUsNote:
        "We're inside Jusgo Supermarket in Central Legacy Plaza. Come in through the supermarket's front entrance and look for the Wireless Place counter (Suite 202). Free parking in the plaza lot.",
      findUsNoteIsPlaceholder: true,
      shopWhileRepairMaxMinutes: 120,
      slotMinutes: 30,
      slotCapacity: 2,
      bookingLeadMinutes: 60,
      bookingDaysAhead: 14,
      reservationHoldHours: 24,
      nearbyAreas: JSON.stringify(["Plano", "Frisco", "Allen", "McKinney", "Richardson"]),
    },
  });

  await db.counter.upsert({ where: { name: "ticket" }, update: {}, create: { name: "ticket", value: 1000 } });

  console.log(`Models: ${models.length}. Price rows written: ${created} (placeholder), kept owner-edited: ${skipped}.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
