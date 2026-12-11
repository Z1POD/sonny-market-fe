// src/lib/telegram-start-param.ts

/**
 * Telegram Mini App `start_param` values are restricted to
 * [A-Za-z0-9_-], so deep-link intent is encoded with a short prefix,
 * e.g. "p_<uuid>" for a product. Add new prefixes here as new
 * deep-link types are introduced (e.g. "c_" for collections).
 */
export type StartParamTarget =
  | { type: "product"; id: string }
  | { type: "store"; id: string }
  | { type: "order"; id: string }
  | { type: "route"; path: string };

const PRODUCT_PREFIX = "p_";
/** "s_<owner id>" opens that creator's storefront. */
const STORE_PREFIX = "s_";
/** "o_<order uuid>" opens that order's detail page (the buyer signs in first; the order must be theirs). */
const ORDER_PREFIX = "o_";

/**
 * Plain-word start_params that map to guarded, param-less pages (detail pages have their own prefix, e.g. "o_<id>"
 * above). Add new entries here
 * as new top-level deep-linkable sections are introduced.
 */
const ROUTE_PARAMS: Record<string, string> = {
  orders: "/orders",
  marketplace: "/marketplace",
};

/** start_param that opens a product ("p_<slug>"); null when the slug has characters Telegram does not allow. */
export function productStartParam(slug: string): string | null {
  return /^[A-Za-z0-9_-]+$/.test(slug) ? PRODUCT_PREFIX + slug : null;
}

/** start_param that opens an order ("o_<uuid>"); null when the id has characters Telegram does not allow. */
export function orderStartParam(id: string): string | null {
  return /^[A-Za-z0-9_-]+$/.test(id) ? ORDER_PREFIX + id : null;
}

export function parseStartParam(raw: string | null | undefined): StartParamTarget | null {
  if (!raw) return null;
  const value = raw.trim();

  if (value.startsWith(PRODUCT_PREFIX)) {
    const id = value.slice(PRODUCT_PREFIX.length);
    return id ? { type: "product", id } : null;
  }

  if (value.startsWith(STORE_PREFIX)) {
    const id = value.slice(STORE_PREFIX.length);
    return id ? { type: "store", id } : null;
  }

  if (value.startsWith(ORDER_PREFIX)) {
    const id = value.slice(ORDER_PREFIX.length);
    return id ? { type: "order", id } : null;
  }

  const routePath = ROUTE_PARAMS[value.toLowerCase()];
  if (routePath) {
    return { type: "route", path: routePath };
  }

  return null;
}