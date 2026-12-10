// src/features/market/contract.ts
//
// Raw shapes of the marketplace endpoints in the Buyer Frontend API contract and
// the pure mappers that turn them into the view models the market UI renders.

import { ambientOf } from "./lib/ambient";
import { pickBlankOptions } from "@/shared/lib/blank-options";
import type {
  CategoryCard,
  Currency,
  Homepage,
  ProductListItem,
  StoreTheme,
  ProductListResponse,
} from "./types";
import { mapViewer3D, type RawViewer3D } from "@/features/studio/contract";
import type { ColorOption, MockupImage, ProductDetail, VariantInfo } from "./api";

export interface RawMoney {
  amount: string;
  currency_code: string;
  currency_symbol: string;
  currency_decimal_places: number;
}

/** Public store detail (`owner.store`, null when the owner has no store). Social links are intentionally not read. */
export interface RawStore {
  name: string;
  bio?: string;
  logo_url?: string | null;
  banner_url?: string | null;
  is_verified?: boolean;
  is_accepting_orders?: boolean;
  /** Storefront theme chosen by the creator. Key names are read tolerantly (see storeTheme). */
  theme?: Record<string, unknown> | null;
}

export interface RawOwner {
  id: string | number;
  /** Buyer-facing name: the store name, falling back to full name, then username. */
  display_name: string;
  store?: RawStore | null;
  avatar_url?: string | null;
  /** Optional store branding (sent when the creator set a store profile). */
  store_name?: string | null;
  logo_url?: string | null;
  banner_url?: string | null;
  store_banner_url?: string | null;
}

/** Option entries sent on every list row / detail (`id` is the option's code string, not a UUID). */
export interface RawAvailableColor { id: string; code: string; name: string; hex: string; sort_order?: number }
export interface RawAvailableSize { id: string; code: string; label: string; sort_order?: number }

export interface RawPublishedListItem {
  /** Not in the contract yet; honoured when the backend adds it (either spelling). */
  is_limited_edition?: boolean;
  edition_size?: number | null;
  id: string;
  slug: string;
  title: string;
  description: string;
  /** Primary mockup (card thumbnail). */
  mockup_url: string | null;
  /** Lowest price a buyer can pay ("From"). */
  price: RawMoney | null;
  owner: RawOwner;
  blank_product_id: string;
  sold_quantity?: number;
  view_count?: number;
  wishlist_count?: number;
  /** False when every variant is sold out. */
  in_stock?: boolean;
  allows_customization_on_top?: boolean;
  /** ASSUMED (also on the detail): material composition & friends, shown in the hero when the list row carries them. */
  material?: unknown;
  materials?: unknown;
  weight_grams?: number | null;
  care_instructions?: string;
  details?: { material?: unknown; materials?: unknown; weight_grams?: number; care_instructions?: string; fit?: string } | null;
  /** Scene background the transparent mockup was captured on; "transparent" when none is set (valid CSS). */
  background_color?: string | null;
  scene?: { background_color?: string | null } | null;
  /** Options with at least one purchasable variant. Empty = temporarily unbuyable. */
  available_colors?: RawAvailableColor[];
  available_sizes?: RawAvailableSize[];
  is_active?: boolean;
  published_at: string;
}

export interface RawMockup {
  id: string;
  url: string;
  thumbnail_url?: string | null;
  label: string;
  /** `variant_matrix.colors[].id` this photo shows; null = every colour. */
  color_id?: string | null;
  is_primary: boolean;
  display_order: number;
}

export interface RawVariantMatrix {
  colors: { id: string; code: string; name: string; hex: string; sort_order?: number }[];
  sizes: { id: string; code: string; label: string; sort_order?: number }[];
  combinations: {
    variant_id: string;
    sku: string;
    /** Either flat ids or the `options` map ({color, size}) the backend sends; the mapper accepts both. */
    color_id?: string;
    size_id?: string;
    options?: Record<string, string>;
    available: boolean;
    /** null = not tracked. */
    stock_quantity?: number | null;
    /** Decimal string — this variant's price. */
    price: string;
  }[];
}

export interface RawPublishedDetail extends RawPublishedListItem {
  design: {
    id: string;
    blank_product_id: string;
    blank_product_slug: string;
    blank_product_name: string;
    default_variant_id: string | null;
  };
  variant_matrix: RawVariantMatrix;
  mockups: RawMockup[];
  /** null / absent → the page has no 3D toggle. */
  viewer_3d?: RawViewer3D | null;
  details?: {
    name?: string;
    brand?: string;
    fit?: string;
    material?: string;
    weight_grams?: number;
    care_instructions?: string;
  };
  tags?: string[];
  stats: { view_count: number; sold_quantity: number; wishlist_count?: number };
  related_products?: RawPublishedListItem[];
}

export interface RawBlankListItem {
  id: string;
  name: string;
  slug: string;
  product_type: string;
  fit_style: string;
  brand?: { id: string; name: string; slug: string } | null;
  categories: { id: string; name: string; slug: string; path: string }[];
  mockup_url: string | null;
  /** Lighter image for lists/grids; preferred for the blank product image. */
  thumbnail_url?: string | null;
  background_color?: string | null;
  scene?: { background_color?: string | null; background?: string | null } | null;
  /** ASSUMED alternatives for the blank's default scene background (any one is enough). */
  default_scene?: { background_color?: string | null; background?: string | null } | null;
  viewer_3d?: { scene?: { background?: string | null } | null } | null;
  currency_code: string;
  /** "From" price: cheapest purchasable variant + minimum production cost (a floor, never a lie). */
  price_from?: RawMoney | null;
  available_colors?: RawAvailableColor[];
  available_sizes?: RawAvailableSize[];
  is_active?: boolean;
  created_at: string;
  /** ASSUMED extra detail fields (any may be absent): */
  /** Composition list (e.g. 90% cotton / 10% polyester); a plain string is accepted too. */
  material?: string | { material: string; percent?: number | null }[] | null;
  materials?: { material: string; percent?: number | null }[] | null;
  composition?: { material: string; percent?: number | null }[] | null;
  details?: { material?: unknown; materials?: unknown } | null;
  weight_gsm?: number | string | null;
  description?: string;
  care_instructions?: string;
  print_zones?: { name?: string; label?: string }[];
  print_methods?: ({ name?: string; label?: string } | string)[];
  /** Free-form extra specs, e.g. { "Care": "Machine wash cold" }. */
  specs?: Record<string, string> | null;
}

/** One row of `GET /products/featured/` (a bare array). `product` has the shape of the matching list row. */
export type RawFeaturedRow =
  | { id: string; kind: "blank"; position: number; product: RawBlankListItem }
  | { id: string; kind: "custom_published"; position: number; product: RawPublishedListItem };

export interface RawCategoryNode {
  id: string;
  name: string;
  slug: string;
  path: string;
  icon?: string;
  product_count?: number;
  children: RawCategoryNode[];
}


const currencyOfMoney = (m: RawMoney): Currency => ({
  code: m.currency_code,
  symbol: m.currency_symbol || m.currency_code,
  decimal_places: m.currency_decimal_places ?? 2,
});

const optionColors = (v: RawAvailableColor[] | undefined) =>
  Array.isArray(v) ? v.map((c) => ({ id: c.id, name: c.name, hex: c.hex || "#9ca3af" })) : undefined;
const optionSizes = (v: RawAvailableSize[] | undefined) => (Array.isArray(v) ? v.map((s) => ({ id: s.id, label: s.label })) : undefined);

/** The API sends both arrays on every row; an empty one means no purchasable combination today. */
const hasNoOptions = (r: { available_colors?: unknown[]; available_sizes?: unknown[] }) =>
  Array.isArray(r.available_colors) && Array.isArray(r.available_sizes) && (r.available_colors.length === 0 || r.available_sizes.length === 0);

/** Store summary for a product row; id-based slug stays the `owner` filter key. */
function storeOfOwner(owner: RawOwner | undefined) {
  const logo = owner?.store?.logo_url || owner?.logo_url || owner?.avatar_url;
  const banner = owner?.store?.banner_url || owner?.banner_url || owner?.store_banner_url;
  return {
    name: owner?.store?.name || owner?.store_name || owner?.display_name || "Creator",
    slug: String(owner?.id ?? ""),
    ...(logo ? { logo_url: logo } : {}),
    ...(banner ? { banner_url: banner } : {}),
    ...(storeTheme(owner?.store) ? { theme: storeTheme(owner?.store) } : {}),
  };
}

const themeStr = (t: Record<string, unknown>, ...keys: string[]) => {
  for (const k of keys) { const v = t[k]; if (typeof v === "string" && v.trim()) return v.trim(); }
  return undefined;
};

/** Creator theme → what the storefront banner needs. Unknown shapes yield undefined (default look). */
export function storeTheme(raw: RawStore | null | undefined): StoreTheme | undefined {
  const t = raw?.theme;
  if (!t || typeof t !== "object") return undefined;
  const out: StoreTheme = {
    banner_url: themeStr(t, "banner_url", "banner_image", "banner"),
    background: themeStr(t, "banner_background", "banner_color", "background", "background_color", "gradient"),
    accent: themeStr(t, "accent_color", "primary_color", "accent", "primary"),
    text: themeStr(t, "text_color", "foreground", "text"),
  };
  return out.banner_url || out.background || out.accent || out.text ? out : undefined;
}

export function mapPublishedListItem(r: RawPublishedListItem): ProductListItem {
  const colors = optionColors(r.available_colors);
  const sizes = optionSizes(r.available_sizes);
  return {
    id: r.id,
    title: r.title,
    slug: r.slug,
    thumbnail_url: r.mockup_url ?? "",
    mockup_url: r.mockup_url,
    retail_price: r.price?.amount ?? "0",
    currency: r.price ? currencyOfMoney(r.price) : { code: "", symbol: "", decimal_places: 2 },
    store: storeOfOwner(r.owner),
    // The contract has no ratings; zero keeps that badge hidden. Limited edition shows only when the backend flags it.
    rating: 0,
    review_count: 0,
    blank_id: r.blank_product_id,
    blank_specs: blankSpecsOf({ material: r.material as never, materials: r.materials as never, details: r.details, weight_gsm: r.weight_grams ?? r.details?.weight_grams, care_instructions: r.care_instructions ?? r.details?.care_instructions, fit_style: r.details?.fit ?? "" }),
    wishlist_count: r.wishlist_count ?? 0,
    sold_quantity: r.sold_quantity ?? 0,
    is_limited_edition: !!r.is_limited_edition,
    edition_size: r.edition_size ?? null,
    // Only "sold out" is surfaced on cards; exact counts are a detail-page matter.
    available_quantity: r.in_stock === false || hasNoOptions(r) ? 0 : null,
    ...(colors ? { available_colors: colors } : {}),
    ...(sizes ? { available_sizes: sizes } : {}),
    created_at: r.published_at,
    kind: "published",
    allows_customization_on_top: r.allows_customization_on_top ?? false,
    blank_product_id: r.blank_product_id,
    background_color: ambientOf(r),
  };
}

const titleCase = (v: string) => v.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

/** Spec chips for a blank: material, weight, fit, print areas and methods, plus any free-form specs. */
export function blankSpecsOf(r: Partial<RawBlankListItem>): { label: string; value: string }[] {
  const out: { label: string; value: string }[] = [];
  const add = (label: string, value: unknown) => {
    const v = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim() : "";
    if (v) out.push({ label, value: v });
  };
  const pick = (v: unknown) => (Array.isArray(v) ? (v as { material: string; percent?: number | null }[]) : null);
  const mats = pick(r.materials) ?? pick(r.material) ?? pick(r.composition) ?? pick(r.details?.materials) ?? pick(r.details?.material);
  if (mats && mats.length) {
    // "90% Cotton · 10% Polyester", biggest share first.
    const text = [...mats]
      .filter((m) => m && m.material)
      .sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0))
      .map((m) => (m.percent ? `${m.percent}% ${m.material}` : m.material))
      .join(" · ");
    add("Material", text);
  } else add("Material", typeof r.material === "string" ? r.material : typeof r.details?.material === "string" ? r.details.material : "");
  if (r.weight_gsm) add("Weight", `${r.weight_gsm} gsm`);
  add("Care", r.care_instructions);
  if (r.fit_style) add("Fit", titleCase(r.fit_style));
  if (r.product_type) add("Type", titleCase(r.product_type));
  const zones = (r.print_zones ?? []).map((z) => z.label || z.name).filter(Boolean) as string[];
  if (zones.length) add("Print areas", zones.join(", "));
  const methods = (r.print_methods ?? []).map((m) => (typeof m === "string" ? m : m.label || m.name)).filter(Boolean) as string[];
  if (methods.length) add("Printing", methods.join(", "));
  for (const [k, v] of Object.entries(r.specs ?? {})) add(k, v);
  return out;
}

export function mapBlankListItem(r: RawBlankListItem): ProductListItem {
  const opts = pickBlankOptions(r);
  const colors = optionColors(r.available_colors);
  const sizes = optionSizes(r.available_sizes);
  return {
    id: r.id,
    title: r.name,
    slug: r.slug,
    thumbnail_url: r.thumbnail_url || r.mockup_url || "",
    mockup_url: r.thumbnail_url || r.mockup_url,
    retail_price: r.price_from?.amount ?? "",
    currency: r.price_from ? currencyOfMoney(r.price_from) : { code: r.currency_code, symbol: r.currency_code },
    store: { name: r.brand?.name ?? "Blank", slug: r.brand?.slug ?? "" },
    rating: 0,
    review_count: 0,
    sold_quantity: 0,
    is_limited_edition: false,
    created_at: r.created_at,
    kind: "blank",
    blank_product_id: r.id,
    blank_specs: blankSpecsOf(r),
    background_color: ambientOf(r),
    ...(opts.colors.length ? { blank_colors: opts.colors } : {}),
    ...(opts.sizes.length ? { blank_sizes: opts.sizes } : {}),
    ...(colors ? { available_colors: colors } : {}),
    ...(sizes ? { available_sizes: sizes } : {}),
  };
}

/** Featured shelf rows → the same list-row view model as everywhere else; rows that can't be bought/customized today are dropped. */
export function mapFeaturedRows(rows: RawFeaturedRow[]): ProductListItem[] {
  const out: ProductListItem[] = [];
  for (const row of [...rows].sort((a, b) => a.position - b.position)) {
    const p = row.product;
    if (!p || p.is_active === false) continue;
    if (row.kind === "blank") {
      if (hasNoOptions(row.product)) continue; // nothing to customize with today
      out.push(mapBlankListItem(row.product));
    } else if (row.kind === "custom_published") {
      out.push(mapPublishedListItem(row.product));
    }
  }
  return out;
}

export const pageOf = (items: ProductListItem[], count: number, next: string | null, page: number, pageSize: number): ProductListResponse => ({
  products: items,
  facets: { categories: [], brands: [], price_ranges: [], ratings: [] },
  sort_options: [],
  current_sort: "newest",
  total_results: count,
  page,
  total_pages: Math.max(1, Math.ceil(count / Math.max(1, pageSize))),
  has_next: !!next,
  has_previous: page > 1,
});

const bySort = <T extends { sort_order?: number }>(a: T, b: T) => (a.sort_order ?? 0) - (b.sort_order ?? 0);

/** Finds the orderable variant for a colour + size, whatever its availability. */
export function findVariant(p: Pick<ProductDetail, "variants">, colorId: string, sizeId: string): VariantInfo | undefined {
  return p.variants.find((v) => v.color_id === colorId && v.size_id === sizeId);
}

/** Mockups to show for a colour: its own photos, plus the colour-agnostic ones; every photo if the colour has none. */
export function mockupsForColor(mockups: MockupImage[], colorId: string | undefined): MockupImage[] {
  if (!colorId) return mockups;
  const own = mockups.filter((m) => m.color_id === colorId);
  if (own.length === 0) return mockups.filter((m) => m.color_id === null).length ? mockups.filter((m) => m.color_id === null) : mockups;
  return [...own, ...mockups.filter((m) => m.color_id === null)].sort((a, b) => a.sort_order - b.sort_order);
}

export function mapPublishedDetail(r: RawPublishedDetail): ProductDetail {
  const matrix = r.variant_matrix ?? { colors: [], sizes: [], combinations: [] };
  const sizeDefs = [...matrix.sizes].sort(bySort);

  const variants: VariantInfo[] = matrix.combinations.map((c) => ({
    variant_id: c.variant_id,
    sku: c.sku,
    color_id: c.color_id ?? c.options?.["color"] ?? "",
    size_id: c.size_id ?? c.options?.["size"] ?? "",
    available: c.available && (c.stock_quantity == null || c.stock_quantity > 0),
    stock_quantity: c.stock_quantity ?? null,
    price: c.price,
  }));

  let colors: ColorOption[] = [...matrix.colors].sort(bySort).map((col) => {
    const mine = variants.filter((v) => v.color_id === col.id);
    const sizes = sizeDefs
      .filter((s) => mine.some((v) => v.size_id === s.id))
      .map((s) => ({ id: s.id, label: s.label, available: !!mine.find((v) => v.size_id === s.id)?.available }));
    return { id: col.id, name: col.name, hex: col.hex || "#cccccc", available: sizes.some((s) => s.available), sizes };
  });

  // Open on the colour of the suggested variant (when it can be bought), else the first colour that can.
  const def = variants.find((v) => v.variant_id === r.design.default_variant_id && v.available);
  const first = colors.find((c) => c.id === def?.color_id) ?? colors.find((c) => c.available);
  if (first) colors = [first, ...colors.filter((c) => c !== first)];

  const prices = variants.filter((v) => v.available).map((v) => parseFloat(v.price)).filter((n) => !Number.isNaN(n));
  const currency: Currency = r.price ? currencyOfMoney(r.price) : { code: "", symbol: "", decimal_places: 2 };
  const fromPrice = prices.length ? Math.min(...prices).toFixed(currency.decimal_places ?? 2) : (r.price?.amount ?? "0");

  const mockups: MockupImage[] = [...(r.mockups ?? [])].sort((a, b) => a.display_order - b.display_order).map((m) => ({
    id: m.id,
    url: m.url,
    thumbnail_url: m.thumbnail_url || m.url,
    label: m.label,
    color_id: m.color_id ?? null,
    is_primary: m.is_primary,
    sort_order: m.display_order,
  }));
  const primaryUrl = mockups.find((m) => m.is_primary)?.url ?? mockups[0]?.url ?? r.mockup_url ?? "";

  const ownerId = String(r.owner?.id ?? "");
  const ownerStore = storeOfOwner(r.owner);
  return {
    id: r.id,
    title: r.title,
    slug: r.slug,
    description: r.description,
    store: {
      id: ownerId,
      name: ownerStore.name,
      slug: ownerId,
      ...(ownerStore.logo_url ? { logo_url: ownerStore.logo_url } : {}),
      ...(ownerStore.banner_url ? { banner_url: ownerStore.banner_url } : {}),
      rating: 0,
      review_count: 0,
      product_count: 0,
      is_verified: false,
    },
    pricing: { retail_price: fromPrice, currency },
    colors,
    variants,
    default_variant_id: r.design.default_variant_id,
    mockups,
    thumbnail_url: r.mockup_url ?? primaryUrl,
    background_color: ambientOf(r) ?? ambientOf({ viewer3d: r.viewer_3d?.scene ? { background: r.viewer_3d.scene.background } : null }),
    viewer3d: r.viewer_3d ? mapViewer3D(r.viewer_3d) : null,
    details: r.details ?? {},
    stats: { view_count: r.stats?.view_count ?? r.view_count ?? 0, wishlist_count: r.stats?.wishlist_count ?? r.wishlist_count ?? 0, sold_quantity: r.stats?.sold_quantity ?? r.sold_quantity ?? 0 },
    tags: r.tags ?? [],
    created_at: r.published_at,
    related_products: (r.related_products ?? []).filter((p) => p.is_active !== false).map(mapPublishedListItem),
    design_id: r.design.id,
    published_product_id: r.id,
    blank_slug: r.design.blank_product_slug,
    allows_customization_on_top: r.allows_customization_on_top ?? false,
    is_limited_edition: !!r.is_limited_edition,
    edition_size: r.edition_size ?? null,
  };
}

export function mapCategories(tree: RawCategoryNode[]): CategoryCard[] {
  return tree.map((n) => ({ id: n.id, name: n.name, slug: n.slug, product_count: n.product_count ?? 0 }));
}

export function flattenCategories(tree: RawCategoryNode[], out: CategoryCard[] = []): CategoryCard[] {
  for (const n of tree) {
    out.push({ id: n.id, name: n.name, slug: n.slug, product_count: n.product_count ?? 0 });
    flattenCategories(n.children ?? [], out);
  }
  return out;
}

/** The contract has no curated homepage; derive the sections from the newest published products. */
export function buildHomepage(items: ProductListItem[], categories: CategoryCard[], featured: ProductListItem[] = []): Homepage {
  const trending = [...items].sort((a, b) => b.sold_quantity - a.sold_quantity).slice(0, 6);
  return {
    hero: [],
    featured,
    trending: { title: "Trending", products: trending },
    new_arrivals: { title: "New arrivals", products: items.slice(0, 6) },
    top_stores: [],
    categories,
  };
}
