// src/features/wishlist/api.ts
//   GET    /wishlist/ids/      { count, product_ids, items:[{product_id, variant_id}] }   (cheap, for hearts)
//   POST   /wishlist/          { product_id, variant_id? }  201 created | 200 already there | 400 unknown product
//   DELETE /wishlist/?product_id=…[&variant_id=…]   always 200 { removed }
//   POST   /wishlist/merge/    { items:[{product_id, variant_id}] }  guest list → account (cap 500)

import { api } from "@/shared/api/client";

export interface WishlistItemRef {
  product_id: string;
  variant_id: string | null;
}

export const MERGE_CAP = 500;

export const wishlistApi = {
  ids: async (): Promise<{ count: number; productIds: string[] }> => {
    const r = await api.get<{ count?: number; product_ids?: string[]; items?: WishlistItemRef[] }>("/wishlist/ids/");
    const ids = r.product_ids ?? [...new Set((r.items ?? []).map((i) => i.product_id))];
    return { count: r.count ?? ids.length, productIds: ids };
  },
  add: (productId: string, variantId?: string | null) =>
    api.post<{ created: boolean }>("/wishlist/", { body: { product_id: productId, ...(variantId ? { variant_id: variantId } : {}) } }),
  /** Without a variant the product is removed for every variant. */
  remove: (productId: string, variantId?: string | null) =>
    api.delete<{ removed: boolean }>("/wishlist/", { params: { product_id: productId, ...(variantId ? { variant_id: variantId } : {}) } }),
  merge: (items: WishlistItemRef[]) =>
    api.post<{ merged: number; skipped: number; product_ids: string[] }>("/wishlist/merge/", { body: { items: items.slice(0, MERGE_CAP) } }),
};
