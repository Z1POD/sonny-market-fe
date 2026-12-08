"use client";
import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";
import { haptics } from "@/shared/lib/haptics";
import { useWishlist } from "./store";

/** Heart toggle. Sits inside links on cards, so it swallows the click. */
export function WishlistButton({ productId, className, size = 16, label }: { productId: string; className?: string; size?: number; label?: string }) {
  const on = useWishlist((s) => !!s.ids[productId]);
  const toggle = useWishlist((s) => s.toggle);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `Remove ${label ?? "product"} from wishlist` : `Add ${label ?? "product"} to wishlist`}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); haptics.impactOccurred("light"); void toggle(productId); }}
      className={cn("grid place-items-center rounded-full transition-all duration-300 active:scale-90", className)}
    >
      <Heart style={{ width: size, height: size }} strokeWidth={1.5} className={cn("transition-colors", on ? "fill-rose-500 text-rose-500" : "text-current")} />
    </button>
  );
}

/** Server count plus this session's own taps; hidden while it is zero unless asked to show it. */
export function useWishlistCount(productId: string, base: number | undefined) {
  const delta = useWishlist((s) => s.delta[productId] ?? 0);
  return Math.max(0, (base ?? 0) + delta);
}
