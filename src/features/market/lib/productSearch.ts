// src/features/market/lib/productSearch.ts
//
// Both /p/$slug and /product/$slug need to lift 
// `ref`, and `utm_*` off the URL and forward them to the actual API
// request — the backend reads these directly off the product-detail
// request itself (see MarketplaceService.get_product_detail and
// TrafficService._determine_source), not from any separate endpoint.

import type { ProductDetailParams } from "../api";

function str(v: unknown): string | undefined {
  return typeof v === "string" && v.length > 0 ? v : undefined;
}

/** URL search of a product page: API attribution plus `view=3d` (open straight in the 3D viewer; never sent to the API). */
export type ProductSearch = ProductDetailParams & { view?: "3d" };

/** The part of the search that goes to the API (cache key + request). */
export const apiParamsOf = ({ view: _view, ...rest }: ProductSearch): ProductDetailParams => rest;

export function parseProductSearch(search: Record<string, unknown>): ProductSearch {
  return {
    view: search.view === "3d" ? "3d" : undefined,
    ref: str(search.ref),
    utm_source: str(search.utm_source),
    utm_medium: str(search.utm_medium),
    utm_campaign: str(search.utm_campaign),
  };
}