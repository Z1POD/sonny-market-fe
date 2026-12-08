// Guest wishlist: {"items":[{"product_id","variant_id"}]} in localStorage until the buyer signs in.
import type { WishlistItemRef } from "./api";

const KEY = "wishlist:v1";

export function readGuest(): WishlistItemRef[] {
  try {
    const raw = typeof localStorage === "undefined" ? null : localStorage.getItem(KEY);
    if (!raw) return [];
    const items = (JSON.parse(raw) as { items?: unknown }).items;
    if (!Array.isArray(items)) return [];
    return items
      .filter((i): i is WishlistItemRef => !!i && typeof (i as WishlistItemRef).product_id === "string")
      .map((i) => ({ product_id: i.product_id, variant_id: typeof i.variant_id === "string" ? i.variant_id : null }));
  } catch {
    return [];
  }
}

export function writeGuest(items: WishlistItemRef[]) {
  try {
    if (items.length === 0) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify({ items }));
  } catch { /* storage unavailable: the heart still works for this session */ }
}

export const toggleGuest = (items: WishlistItemRef[], productId: string, on: boolean): WishlistItemRef[] =>
  on
    ? items.some((i) => i.product_id === productId) ? items : [...items, { product_id: productId, variant_id: null }]
    : items.filter((i) => i.product_id !== productId);
