import { describe, expect, it } from "vitest";
import {
  basePrice,
  computeEstimate,
  decodeSelections,
  encodeSelections,
  formatEta,
  formatMoney,
  formatPrice,
  formatWarranty,
  fromPrice,
  issueAvailability,
  multiRepairDiscount,
  quoteMessage,
  readyLabel,
  shopWhileRepairEligible,
  tierOptions,
  type IssueInfo,
  type PriceRow,
  type TierInfo,
} from "@/lib/pricing";

const tiers: TierInfo[] = [
  { slug: "original", name: "Original", description: "", sortOrder: 2 },
  { slug: "standard", name: "Standard", description: "", sortOrder: 0 },
  { slug: "premium", name: "Premium", description: "", sortOrder: 1 },
];

const issues: IssueInfo[] = [
  { slug: "screen", name: "Screen replacement", label: "", appliesTo: ["phone", "tablet"] },
  { slug: "battery", name: "Battery replacement", label: "", appliesTo: ["phone", "tablet"] },
  { slug: "camera", name: "Camera repair", label: "", appliesTo: ["phone", "tablet"] },
  { slug: "back-glass", name: "Back glass repair", label: "", appliesTo: ["phone"] },
  { slug: "water", name: "Water damage repair", label: "", appliesTo: ["phone", "tablet"] },
  { slug: "other", name: "Other repair", label: "", appliesTo: ["phone", "tablet"] },
];

function row(p: Partial<PriceRow> & Pick<PriceRow, "issueSlug" | "tierSlug">): PriceRow {
  return {
    price: null,
    priceMin: null,
    priceMax: null,
    etaMinutes: 60,
    warrantyDays: 90,
    includesFreeGlass: false,
    needsDiagnostic: false,
    available: true,
    isPlaceholder: false,
    ...p,
  };
}

const rows: PriceRow[] = [
  row({ issueSlug: "screen", tierSlug: "standard", price: 12900, etaMinutes: 45, warrantyDays: 90, includesFreeGlass: true }),
  row({ issueSlug: "screen", tierSlug: "premium", price: 16900, etaMinutes: 45, warrantyDays: 180, includesFreeGlass: true }),
  row({ issueSlug: "screen", tierSlug: "original", price: 20900, etaMinutes: 45, warrantyDays: 365, includesFreeGlass: true }),
  row({ issueSlug: "battery", tierSlug: "standard", price: 6900, etaMinutes: 30, warrantyDays: 180 }),
  row({ issueSlug: "camera", tierSlug: "standard", priceMin: 4900, priceMax: 12900, etaMinutes: 60 }),
  row({ issueSlug: "back-glass", tierSlug: "standard", available: false }),
  row({ issueSlug: "water", tierSlug: "standard", needsDiagnostic: true, etaMinutes: 1440 }),
  // "other" has no rows at all
];

const est = (selections: { issueSlug: string; tierSlug?: string }[], extra: Partial<Parameters<typeof computeEstimate>[0]> = {}) =>
  computeEstimate({ deviceTypeSlug: "phone", issues, tiers, rows, selections, ...extra });

describe("basePrice", () => {
  it("returns the fixed price for (issue, tier)", () => {
    expect(basePrice(rows, "screen", "premium")).toEqual({ min: 16900, max: 16900 });
  });
  it("returns a range when the row has priceMin/priceMax", () => {
    expect(basePrice(rows, "camera", "standard")).toEqual({ min: 4900, max: 12900 });
  });
  it("returns null for missing, unavailable or diagnostic rows", () => {
    expect(basePrice(rows, "screen", "nope")).toBeNull();
    expect(basePrice(rows, "back-glass", "standard")).toBeNull();
    expect(basePrice(rows, "water", "standard")).toBeNull();
  });
  it("normalises a reversed range", () => {
    const r = [row({ issueSlug: "x", tierSlug: "standard", priceMin: 9000, priceMax: 5000 })];
    expect(basePrice(r, "x", "standard")).toEqual({ min: 5000, max: 9000 });
  });
});

describe("issueAvailability", () => {
  const issue = (slug: string) => issues.find((i) => i.slug === slug)!;
  it("priced when a quotable row exists", () => expect(issueAvailability(rows, issue("screen"), "phone")).toBe("priced"));
  it("diagnostic when the row needs diagnostic", () => expect(issueAvailability(rows, issue("water"), "phone")).toBe("diagnostic"));
  it("diagnostic when the issue has no price rows", () => expect(issueAvailability(rows, issue("other"), "phone")).toBe("diagnostic"));
  it("unsupported when every row is unavailable", () => expect(issueAvailability(rows, issue("back-glass"), "phone")).toBe("unsupported"));
  it("unsupported when the issue does not apply to the device type", () =>
    expect(issueAvailability([], issue("back-glass"), "tablet")).toBe("unsupported"));
});

describe("tierOptions", () => {
  it("lists tiers in tier sort order regardless of input order", () => {
    expect(tierOptions(rows, "screen", tiers).map((o) => o.tier.slug)).toEqual(["standard", "premium", "original"]);
  });
  it("carries each tier's own warranty", () => {
    expect(tierOptions(rows, "screen", tiers).map((o) => o.warrantyDays)).toEqual([90, 180, 365]);
  });
  it("is empty for issues with nothing quotable", () => {
    expect(tierOptions(rows, "water", tiers)).toEqual([]);
  });
});

describe("computeEstimate", () => {
  it("prices a single repair with the requested tier", () => {
    const e = est([{ issueSlug: "screen", tierSlug: "premium" }]);
    expect(e.status).toBe("ok");
    expect(e.totalMin).toBe(16900);
    expect(e.totalMax).toBe(16900);
    expect(e.isRange).toBe(false);
    expect(e.etaMinutes).toBe(45);
    expect(e.warrantyDays).toBe(180);
    expect(e.includesFreeGlass).toBe(true);
  });

  it("defaults to the first (standard) tier when none or an invalid tier is given", () => {
    expect(est([{ issueSlug: "screen" }]).totalMin).toBe(12900);
    expect(est([{ issueSlug: "screen", tierSlug: "bogus" }]).totalMin).toBe(12900);
  });

  it("combines multiple issues into one total and sums ETAs", () => {
    const e = est([{ issueSlug: "screen", tierSlug: "standard" }, { issueSlug: "battery" }]);
    expect(e.totalMin).toBe(12900 + 6900);
    expect(e.etaMinutes).toBe(75);
    expect(e.warrantyDays).toBe(90); // shortest warranty is quoted
  });

  it("produces a range when any repair has variables", () => {
    const e = est([{ issueSlug: "screen" }, { issueSlug: "camera" }]);
    expect(e.isRange).toBe(true);
    expect(e.totalMin).toBe(12900 + 4900);
    expect(e.totalMax).toBe(12900 + 12900);
  });

  it("marks diagnostic issues but still prices the rest", () => {
    const e = est([{ issueSlug: "screen" }, { issueSlug: "water" }]);
    expect(e.status).toBe("ok");
    expect(e.needsDiagnostic).toBe(true);
    expect(e.lines.map((l) => l.kind)).toEqual(["priced", "diagnostic"]);
    expect(e.totalMin).toBe(12900);
  });

  it("diagnostic_only when nothing has a fixed price", () => {
    const e = est([{ issueSlug: "water" }, { issueSlug: "other" }]);
    expect(e.status).toBe("diagnostic_only");
    expect(e.etaMinutes).toBeNull();
    expect(e.totalMin).toBe(0);
  });

  it("unsupported_only for combos we don't offer", () => {
    expect(est([{ issueSlug: "back-glass" }]).status).toBe("unsupported_only");
    const tablet = est([{ issueSlug: "back-glass" }], { deviceTypeSlug: "tablet" });
    expect(tablet.lines[0].kind).toBe("unsupported");
  });

  it("empty with no selections; ignores unknown and duplicate issues", () => {
    expect(est([]).status).toBe("empty");
    expect(est([{ issueSlug: "nope" }]).status).toBe("empty");
    const e = est([{ issueSlug: "battery" }, { issueSlug: "battery" }]);
    expect(e.lines).toHaveLength(1);
    expect(e.totalMin).toBe(6900);
  });

  it("free glass flag only when a priced repair includes it", () => {
    expect(est([{ issueSlug: "battery" }]).includesFreeGlass).toBe(false);
    expect(est([{ issueSlug: "battery" }, { issueSlug: "screen" }]).includesFreeGlass).toBe(true);
  });

  it("flags placeholder prices", () => {
    const r = [row({ issueSlug: "battery", tierSlug: "standard", price: 5000, isPlaceholder: true })];
    expect(computeEstimate({ deviceTypeSlug: "phone", issues, tiers, rows: r, selections: [{ issueSlug: "battery" }] }).hasPlaceholderPrices).toBe(true);
  });

  it("applies a flat multi-repair discount to every repair after the most expensive", () => {
    const e = est([{ issueSlug: "battery" }, { issueSlug: "screen" }], {
      settings: { multiRepairDiscountType: "flat", multiRepairDiscountValue: 1000, diagnosticFeeCents: 0 },
    });
    expect(e.subtotalMin).toBe(19800);
    expect(e.discountMin).toBe(1000);
    expect(e.totalMin).toBe(18800);
  });

  it("applies a percent discount to the cheaper repairs only, on both ends of a range", () => {
    const e = est([{ issueSlug: "screen" }, { issueSlug: "camera" }], {
      settings: { multiRepairDiscountType: "percent", multiRepairDiscountValue: 10, diagnosticFeeCents: 0 },
    });
    // screen 12900 is most expensive by max? camera max 12900 ties -> sort is stable by min: screen first
    expect(e.discountMin).toBe(490);
    expect(e.discountMax).toBe(1290);
  });

  it("no discount with a single repair or when disabled", () => {
    const s = { multiRepairDiscountType: "flat" as const, multiRepairDiscountValue: 1000, diagnosticFeeCents: 0 };
    expect(est([{ issueSlug: "screen" }], { settings: s }).discountMin).toBe(0);
    expect(est([{ issueSlug: "screen" }, { issueSlug: "battery" }]).discountMin).toBe(0);
  });

  it("diagnostic lines are not discounted or counted", () => {
    const e = est([{ issueSlug: "screen" }, { issueSlug: "water" }], {
      settings: { multiRepairDiscountType: "flat", multiRepairDiscountValue: 1000, diagnosticFeeCents: 0 },
    });
    expect(e.discountMin).toBe(0);
  });
});

describe("multiRepairDiscount", () => {
  it("never discounts a repair below $0", () => {
    const d = multiRepairDiscount(
      [{ min: 10000, max: 10000 }, { min: 500, max: 500 }],
      { multiRepairDiscountType: "flat", multiRepairDiscountValue: 2000, diagnosticFeeCents: 0 },
    );
    expect(d.discountMin).toBe(500);
  });
  it("caps percent at 100", () => {
    const d = multiRepairDiscount(
      [{ min: 10000, max: 10000 }, { min: 500, max: 500 }],
      { multiRepairDiscountType: "percent", multiRepairDiscountValue: 150, diagnosticFeeCents: 0 },
    );
    expect(d.discountMin).toBe(500);
  });
});

describe("fromPrice", () => {
  it("finds the lowest quotable price", () => {
    expect(fromPrice(rows, "screen")).toBe(12900);
    expect(fromPrice(rows)).toBe(4900);
    expect(fromPrice(rows, "water")).toBeNull();
  });
});

describe("shopWhileRepairEligible", () => {
  it("true for quick fixed repairs under the threshold", () => {
    expect(shopWhileRepairEligible(est([{ issueSlug: "screen" }]), 120)).toBe(true);
  });
  it("false when over the threshold or needs diagnostic", () => {
    expect(shopWhileRepairEligible(est([{ issueSlug: "screen" }, { issueSlug: "battery" }]), 60)).toBe(false);
    expect(shopWhileRepairEligible(est([{ issueSlug: "screen" }, { issueSlug: "water" }]), 120)).toBe(false);
  });
});

describe("formatting", () => {
  it("money", () => {
    expect(formatMoney(12900)).toBe("$129");
    expect(formatMoney(1999)).toBe("$19.99");
    expect(formatMoney(150000)).toBe("$1,500");
    expect(formatPrice(4900, 12900)).toBe("$49–$129");
    expect(formatPrice(4900, 4900)).toBe("$49");
  });
  it("eta", () => {
    expect(formatEta(30)).toBe("30 min");
    expect(formatEta(60)).toBe("1 hr");
    expect(formatEta(90)).toBe("1.5 hrs");
    expect(formatEta(180)).toBe("3 hrs");
    expect(formatEta(480)).toBe("Same day");
    expect(formatEta(1440)).toBe("1 business day");
    expect(formatEta(2880)).toBe("2 business days");
    expect(readyLabel(60)).toBe("Ready in about 1 hr");
    expect(readyLabel(480)).toBe("Ready same day");
    expect(readyLabel(null)).toBe("Time depends on diagnostic");
  });
  it("warranty", () => {
    expect(formatWarranty(90)).toBe("90-day warranty");
    expect(formatWarranty(365)).toBe("1-year warranty");
    expect(formatWarranty(0)).toBe("No warranty");
  });
  it("quote message includes each line and the total", () => {
    const msg = quoteMessage("iPhone 14", est([{ issueSlug: "screen", tierSlug: "premium" }, { issueSlug: "water" }]));
    expect(msg).toContain("iPhone 14");
    expect(msg).toContain("Screen replacement (Premium): $169");
    expect(msg).toContain("Water damage repair: needs diagnostic");
    expect(msg).toContain("Estimated total: $169");
  });
});

describe("selection encoding", () => {
  it("round-trips", () => {
    const s = [{ issueSlug: "screen", tierSlug: "premium" }, { issueSlug: "battery", tierSlug: null }];
    expect(decodeSelections(encodeSelections(s))).toEqual(s);
  });
  it("rejects junk", () => {
    expect(decodeSelections("screen:<script>,ok,../etc")).toEqual([{ issueSlug: "ok", tierSlug: null }]);
    expect(decodeSelections(null)).toEqual([]);
  });
});
