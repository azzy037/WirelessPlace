import { describe, expect, it } from "vitest";
import { CSV_COLUMNS, TEMPLATE_CSV, parseBool, parseMoney, slugify, toCsv, validateImport, type ImportContext } from "@/lib/csv-import";

const ctx: ImportContext = {
  deviceTypes: [
    { id: 1, slug: "phone", name: "Phone" },
    { id: 2, slug: "tablet", name: "Tablet" },
  ],
  brands: [
    { id: 1, slug: "apple", name: "Apple" },
    { id: 2, slug: "samsung", name: "Samsung" },
  ],
  issues: [
    { id: 1, slug: "screen-replacement", name: "Screen replacement" },
    { id: 2, slug: "camera-repair", name: "Camera repair" },
    { id: 3, slug: "water-damage-repair", name: "Water damage repair" },
    { id: 4, slug: "back-glass-repair", name: "Back glass repair" },
  ],
  tiers: [
    { id: 1, slug: "standard", name: "Standard", defaultWarrantyDays: 90 },
    { id: 2, slug: "original", name: "Original", defaultWarrantyDays: 365 },
  ],
  models: [
    { id: 10, slug: "iphone-15", name: "iPhone 15", brandId: 1, deviceTypeId: 1 },
    { id: 11, slug: "ipad-10th-gen", name: "iPad (10th gen)", brandId: 1, deviceTypeId: 2 },
  ],
  freeGlassDefault: true,
};

const header = CSV_COLUMNS.join(",");

describe("parsers", () => {
  it("money", () => {
    expect(parseMoney("129")).toBe(12900);
    expect(parseMoney("$1,299.5")).toBe(129950);
    expect(parseMoney("")).toBeNull();
    expect(Number.isNaN(parseMoney("12.345"))).toBe(true);
    expect(Number.isNaN(parseMoney("abc"))).toBe(true);
  });
  it("bool", () => {
    expect(parseBool("Yes")).toBe(true);
    expect(parseBool("0")).toBe(false);
    expect(parseBool("")).toBeNull();
    expect(parseBool("maybe")).toBeUndefined();
  });
  it("slugify", () => {
    expect(slugify("iPad (10th gen)")).toBe("ipad-10th-gen");
    expect(slugify("Galaxy S24 Ultra")).toBe("galaxy-s24-ultra");
  });
});

describe("validateImport", () => {
  it("accepts the shipped template with no errors", () => {
    const r = validateImport(TEMPLATE_CSV, ctx);
    expect(r.errors).toEqual([]);
    expect(r.rows).toHaveLength(6);
    expect(r.newModels.map((m) => m.slug)).toEqual(["galaxy-a16"]);
  });

  it("matches existing models by slug or name, issues/tiers by slug or name", () => {
    const csv = `device_type,brand,model,issue,tier,price\nPhone,apple,iphone 15,Screen replacement,Original,$229\n`;
    const r = validateImport(csv, ctx);
    expect(r.errors).toEqual([]);
    expect(r.rows[0]).toMatchObject({ modelId: 10, issueId: 1, tierId: 2, price: 22900, warrantyDays: 365, includesFreeGlass: true });
  });

  it("applies defaults: tier standard, free glass from settings for phones only, eta 60", () => {
    const csv = `device_type,brand,model,issue,tier,price\nphone,Apple,iPhone 15,screen-replacement,,100\ntablet,Apple,iPad (10th gen),screen-replacement,,100\n`;
    const r = validateImport(csv, ctx);
    expect(r.errors).toEqual([]);
    expect(r.rows[0]).toMatchObject({ tierId: 1, includesFreeGlass: true, etaMinutes: 60, warrantyDays: 90 });
    expect(r.rows[1].includesFreeGlass).toBe(false);
  });

  it("reports every row error with its line number", () => {
    const csv = [
      header,
      "phone,Apple,iPhone 15,iphone-15,,screen-replacement,standard,abc,,,45,90,yes,no,yes",
      "phone,Nokia,3310,,,screen-replacement,standard,50,,,45,90,yes,no,yes",
      "phone,Apple,iPhone 15,iphone-15,,camera-repair,standard,,90,50,60,90,yes,no,yes",
      "phone,Apple,iPhone 15,iphone-15,,camera-repair,standard,10,10,20,60,90,yes,no,yes",
      "phone,Apple,iPhone 15,iphone-15,,screen-replacement,standard,,,,45,90,yes,no,yes",
      "phone,Apple,iPhone 15,iphone-15,,bogus,standard,50,,,45,90,maybe,no,yes",
      "tablet,Apple,iPhone 15,iphone-15,,screen-replacement,original,50,,,45,90,yes,no,yes",
    ].join("\n");
    const r = validateImport(csv, ctx);
    const byLine = (l: number) => r.errors.filter((e) => e.line === l).map((e) => e.message).join(" | ");
    expect(byLine(2)).toMatch(/Bad price/);
    expect(byLine(3)).toMatch(/Unknown brand "Nokia"/);
    expect(byLine(4)).toMatch(/price_min is higher/);
    expect(byLine(5)).toMatch(/not both/);
    expect(byLine(6)).toMatch(/No price/);
    expect(byLine(7)).toMatch(/Unknown issue/);
    expect(byLine(7)).toMatch(/free_glass/);
    expect(byLine(8)).toMatch(/different device type/);
    expect(r.rows).toHaveLength(0);
  });

  it("flags duplicates within the file", () => {
    const csv = `device_type,brand,model,issue,tier,price\nphone,Apple,iPhone 15,screen-replacement,standard,100\nphone,Apple,iphone-15,screen-replacement,standard,110\n`;
    const r = validateImport(csv, ctx);
    expect(r.errors).toEqual([{ line: 3, message: "Duplicate of line 2 (same model, issue and tier)" }]);
  });

  it("allows no price when needs_diagnostic or not available", () => {
    const csv = `device_type,brand,model,issue,tier,price,needs_diagnostic,available\nphone,Apple,iPhone 15,water-damage-repair,standard,,yes,\nphone,Apple,iPhone 15,back-glass-repair,standard,,,no\n`;
    const r = validateImport(csv, ctx);
    expect(r.errors).toEqual([]);
    expect(r.rows.map((x) => [x.needsDiagnostic, x.available])).toEqual([[true, true], [false, false]]);
  });

  it("rejects files without required columns", () => {
    const r = validateImport("model,price\niPhone,100\n", ctx);
    expect(r.errors[0].message).toMatch(/Missing column/);
  });

  it("handles Excel BOM and header spacing/case", () => {
    const csv = `﻿Device Type,Brand,Model,Issue,Tier,Price\nphone,Apple,iPhone 15,screen-replacement,standard,100\n`;
    expect(validateImport(csv, ctx).errors).toEqual([]);
  });

  it("rejects empty files", () => {
    expect(validateImport(`${header}\n`, ctx).errors[0].message).toMatch(/no data rows/);
  });
});

describe("export", () => {
  it("round-trips through validation", () => {
    const csv = toCsv([
      { deviceType: "phone", brand: "Apple", model: "iPhone 15", modelSlug: "iphone-15", releaseYear: 2023, issue: "screen-replacement", tier: "standard", price: 14900, priceMin: null, priceMax: null, etaMinutes: 45, warrantyDays: 90, includesFreeGlass: true, needsDiagnostic: false, available: true },
      { deviceType: "phone", brand: "Apple", model: "iPhone 15", modelSlug: "iphone-15", releaseYear: 2023, issue: "camera-repair", tier: "standard", price: null, priceMin: 4950, priceMax: 12900, etaMinutes: 60, warrantyDays: 90, includesFreeGlass: true, needsDiagnostic: false, available: true },
    ]);
    expect(csv.split("\n")[0]).toBe(header);
    const r = validateImport(csv, ctx);
    expect(r.errors).toEqual([]);
    expect(r.rows[1]).toMatchObject({ priceMin: 4950, priceMax: 12900 });
  });
});
