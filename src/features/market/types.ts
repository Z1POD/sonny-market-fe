// src/features/market/types.ts
//
// Lightweight types for the public product-browsing side of the marketplace
// (homepage, listing/search, store & category pages).
//
// Full single-product types (`ProductDetail`, `ColorVariant`, `CartItem`,
// etc.) live in `./api.ts` next to the API calls that return them, so this
// feature stays self-contained with no dependency on an external types
// module.

export interface Currency {
  code: string;
  symbol: string;
  name?: string;
  decimal_places?: number;
}

/** Creator-chosen storefront look. */
export interface StoreTheme {
  banner_url?: string;
  /** CSS colour or gradient shown behind / instead of the banner image. */
  background?: string;
  accent?: string;
  text?: string;
}

export interface ProductListItem {
  /** Blank products: material and production details shown in place of the category pills. */
  blank_specs?: { label: string; value: string }[];
  /** Published pieces: the blank product they are printed on. */
  blank_id?: string;
  id: string;
  title: string;
  slug: string;
  thumbnail_url: string;
  mockup_url?: string | null;
  retail_price: string;
  currency: Currency;
  store: { name: string; slug: string; logo_url?: string; banner_url?: string; theme?: StoreTheme };
  /** Blank products only: available colours and sizes (when the API provides them). */
  blank_colors?: { name: string; hex: string }[];
  blank_sizes?: string[];
  /** Options a buyer can order today (both kinds). The list row carries them, so cards and the hero need no extra call. */
  available_colors?: { id: string; name: string; hex: string }[];
  available_sizes?: { id: string; label: string }[];
  rating: number;
  review_count: number;
  /** How many buyers hearted it (rides on every card payload). */
  wishlist_count?: number;
  sold_quantity: number;
  is_limited_edition: boolean;
  /** Total copies in a limited edition (null/absent = unspecified). */
  edition_size?: number | null;
  created_at: string;
  /** "blank" = unprinted base the buyer customizes (no detail page, card goes straight to the studio). */
  available_quantity?: number | null;
  kind?: "published" | "blank";
  /** Published products: whether the creator allows customizing on top of the design. */
  allows_customization_on_top?: boolean;
  blank_product_id?: string;
  /** Scene background (hex OR linear/radial-gradient string) the creator app captured the transparent mockup against. */
  background_color?: string | null;
}

export interface HomepageCollection {
  id: string;
  name: string;
  slug: string;
  description?: string;
  banner_url?: string;
  mobile_banner_url?: string;
  product_count: number;
  products: ProductListItem[];
}

export interface HomepageSection {
  title: string;
  products: ProductListItem[];
}

export interface StoreCard {
  id: string;
  name: string;
  slug: string;
  logo_url?: string;
  banner_url?: string;
  rating: number;
  review_count: number;
  product_count: number;
}

export interface CategoryCard {
  id: string;
  name: string;
  slug: string;
  product_count: number;
}

export interface Homepage {
  hero: HomepageCollection[];
  /** Admin-curated shelf (`/products/featured/`): platform blanks and custom published products, in position order. */
  featured: ProductListItem[];
  trending: HomepageSection;
  new_arrivals: HomepageSection;
  top_stores: StoreCard[];
  categories: CategoryCard[];
}

export interface ProductListParams {
  q?: string;
  category?: string;
  brand?: string;
  store?: string;
  /** Only creator pieces printed on this blank product (id). ASSUMED backend filter: `blank_product`. */
  blank?: string;
  min_price?: number;
  max_price?: number;
  size?: string;
  color?: string;
  fit?: string;
  gender?: string;
  min_rating?: number;
  sort?: "popular" | "newest" | "price_low" | "price_high" | "rating";
  page?: number;
  page_size?: number;
}

export interface Facet {
  slug?: string;
  range?: string;
  rating?: number;
  name?: string;
  label: string;
  count: number;
}

export interface ProductListResponse {
  products: ProductListItem[];
  facets: {
    categories: Facet[];
    brands: Facet[];
    price_ranges: Facet[];
    ratings: Facet[];
  };
  sort_options: { value: string; label: string }[];
  current_sort: string;
  total_results: number;
  page: number;
  total_pages: number;
  has_next: boolean;
  has_previous: boolean;
}

