// Wishlist state: which product ids are hearted, plus a local count offset so the number on a card moves
// the moment the heart is tapped. Guests persist to localStorage; signed-in buyers use the backend and the
// guest list is merged into the account on login. Optimistic: only a real 400/401 reverts the heart.
import { create } from "zustand";
import { ApiError } from "@/shared/api/client";
import { useAuthStore } from "@/features/auth/store";
import { wishlistApi } from "./api";
import { readGuest, toggleGuest, writeGuest } from "./guest";

interface WishlistState {
  ids: Record<string, true>;
  /** Count offset per product since the card data was loaded (+1 hearted, -1 un-hearted). */
  delta: Record<string, number>;
  toggle: (productId: string) => Promise<void>;
  load: () => Promise<void>;
}

const toMap = (ids: string[]) => Object.fromEntries(ids.map((i) => [i, true as const]));
const signedIn = () => useAuthStore.getState().status === "authenticated";

export const useWishlist = create<WishlistState>((set, get) => ({
  ids: toMap(readGuest().map((i) => i.product_id)),
  delta: {},

  async load() {
    if (!signedIn()) {
      set({ ids: toMap(readGuest().map((i) => i.product_id)), delta: {} });
      return;
    }
    try {
      const guest = readGuest();
      if (guest.length) {
        // Merge once, then drop the local copy. A failed merge keeps it for the next sign-in.
        await wishlistApi.merge(guest);
        writeGuest([]);
      }
      const { productIds } = await wishlistApi.ids();
      set({ ids: toMap(productIds), delta: {} });
    } catch { /* offline: keep what we have */ }
  },

  async toggle(productId) {
    const on = !get().ids[productId];
    const apply = (value: boolean) =>
      set((s) => {
        const ids = { ...s.ids };
        if (value) ids[productId] = true; else delete ids[productId];
        return { ids, delta: { ...s.delta, [productId]: (s.delta[productId] ?? 0) + (value ? 1 : -1) } };
      });
    apply(on);
    if (!signedIn()) {
      writeGuest(toggleGuest(readGuest(), productId, on));
      return;
    }
    try {
      if (on) await wishlistApi.add(productId); else await wishlistApi.remove(productId);
    } catch (e) {
      // Only a definite rejection undoes the heart; network trouble keeps it.
      if (e instanceof ApiError && (e.status === 400 || e.status === 401)) apply(!on);
    }
  },
}));

let started = false;
/** Call once at app start: loads the list now and again whenever the sign-in state changes. */
export function startWishlistSync() {
  if (started) return;
  started = true;
  void useWishlist.getState().load();
  let last = useAuthStore.getState().status;
  useAuthStore.subscribe((s) => {
    if (s.status === last) return;
    last = s.status;
    if (s.status === "authenticated" || s.status === "unauthenticated") void useWishlist.getState().load();
  });
}
