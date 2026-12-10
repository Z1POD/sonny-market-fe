import { describe, expect, it } from "vitest";
import { mapFeaturedRows, type RawFeaturedRow } from "./contract";
import { formatPrice } from "@/lib/format";

const colors = [{ id: "white", code: "white", name: "White", hex: "#FFFFFF", sort_order: 0 }];
const sizes = [{ id: "m", code: "m", label: "Medium", sort_order: 0 }];

const rows: RawFeaturedRow[] = [
  {
    id: "p2", kind: "blank", position: 1,
    product: {
      id: "b1", name: "Classic Cotton Tee", slug: "classic-cotton-tee", product_type: "tshirt", fit_style: "regular",
      brand: null, categories: [], mockup_url: null, thumbnail_url: null, currency_code: "USD",
      background_color: "#101010", available_colors: colors, available_sizes: sizes, is_active: true, created_at: "2026-12-05T00:00:00Z",
    },
  },
  {
    id: "p1", kind: "custom_published", position: 0,
    product: {
      id: "c1", slug: "sunset-tee", title: "Sunset Tee", description: "", mockup_url: "https://x/y.png",
      price: { amount: "82.00", currency_code: "USD", currency_symbol: "$", currency_decimal_places: 2 },
      owner: { id: "o1", display_name: "creator" }, blank_product_id: "b1", in_stock: true,
      background_color: "#1c2a3a", available_colors: colors, available_sizes: sizes, is_active: true, published_at: "2026-12-05T00:00:00Z",
    },
  },
];

describe("mapFeaturedRows", () => {
  it("orders by position and keeps both kinds", () => {
    const out = mapFeaturedRows(rows);
    expect(out.map((p) => [p.kind, p.slug])).toEqual([["published", "sunset-tee"], ["blank", "classic-cotton-tee"]]);
  });
  it("carries options and background from the row (no extra call)", () => {
    const [pub, blank] = mapFeaturedRows(rows);
    expect(pub!.available_colors).toEqual([{ id: "white", name: "White", hex: "#FFFFFF" }]);
    expect(pub!.available_sizes).toEqual([{ id: "m", label: "Medium" }]);
    expect(pub!.background_color).toBe("#1c2a3a");
    expect(blank!.background_color).toBe("#101010");
    expect(blank!.retail_price).toBe("");
  });
  it("drops a blank with nothing to customize and flags an unbuyable published piece sold out", () => {
    const blank = rows[0] as Extract<RawFeaturedRow, { kind: "blank" }>;
    const pub = rows[1] as Extract<RawFeaturedRow, { kind: "custom_published" }>;
    const out = mapFeaturedRows([
      { ...blank, product: { ...blank.product, available_sizes: [] } },
      { ...pub, product: { ...pub.product, available_colors: [] } },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]!.available_quantity).toBe(0);
  });
});

describe("formatPrice decimals", () => {
  const usd = { code: "USD", symbol: "$", decimal_places: 2 };
  it("hides zero decimals, shows real ones, and shows all when asked", () => {
    expect(formatPrice("82.00", usd)).toBe("$82");
    expect(formatPrice("82.50", usd)).toBe("$82.50");
    expect(formatPrice("82.00", usd, false, { showDecimals: true })).toBe("$82.00");
    expect(formatPrice("82.4", usd, false, { hideDecimals: true })).toBe("$82");
  });
});
