// src/features/market/components/ProductCard.tsx

import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Loader2, Palette, Plus, Star } from "lucide-react";
import { appToast as toast } from "@/lib/toaster";
import { haptics } from "@/shared/lib/haptics";
import { useCart } from "../store";
import { shortSize } from "../lib/size";
import { useBlankOptions } from "@/shared/lib/blank-options";
import { LimitedBadge } from "./LimitedBadge";
import { productQuery } from "../queries";
import { OUT_OF_STOCK_MESSAGE } from "../stock";
import type { ProductListItem } from "../types";
import { formatPrice } from "@/lib/format";
import { ambientOf, stageBackground } from "../lib/ambient";
import { ColorDot } from "@/shared/components/ColorDot";
import { Tip } from "@/components/ui/tip";
import { getStockBadge } from "../stock";

// Identifies the parent page so the card can adapt its radius/layout.
type CardPageOrigin = "catalog" | "landing" | "cart-recommendations" | "orders";

interface Props {
  product: ProductListItem;
  size?: "default" | "compact" | "tall" | "wide";
  /** Identifies the parent page to dynamically change layout styling like border radius */
  page?: CardPageOrigin;
}

/** Same look as the "Added to bag" toast on the product page. */
export const ADDED_TOAST_CLASSES = {
  toast: "!border-border !bg-popover !text-popover-foreground",
  title: "!text-primary-ink",
  description: "!text-muted-foreground",
  actionButton: "!bg-primary !text-primary-foreground",
};
export const SOLD_OUT_TOAST_CLASSES = {
  toast: "!border-red-500/20 !bg-surface/80 backdrop-blur-xl",
  title: "!text-red-500",
  description: "!text-muted-foreground",
};

/** Available colours (dots) and sizes of a blank. */
function BlankAttributes({ product }: { product: ProductListItem }) {
  const { colors, sizes } = useBlankOptions(product.slug, { colors: product.blank_colors ?? [], sizes: product.blank_sizes ?? [] });
  if (colors.length === 0 && sizes.length === 0) return null;
  return (
    <div className="space-y-1.5 text-[11px] text-muted-foreground">
      {colors.length > 0 && (
        <div className="flex items-center gap-1" aria-label={`${colors.length} colors`}>
          {colors.slice(0, 5).map((c) => (
            <ColorDot key={c.name + c.hex} hex={c.hex} size={14} title={c.name} />
          ))}
          {colors.length > 5 && <span className="ml-0.5 text-[10px] font-medium">+{colors.length - 5}</span>}
        </div>
      )}
      {sizes.length > 0 && <p className="truncate">{[...new Set(sizes.map(shortSize))].join(" · ")}</p>}
    </div>
  );
}

export function ProductCard({ product, size = "default", page: _page }: Props) {
  const image = product.mockup_url || product.thumbnail_url;
  const stockBadge = getStockBadge(product);
  const qc = useQueryClient();
  const addToCart = useCart((s) => s.add);
  const openCart = useCart((s) => s.openDrawer);
  const [adding, setAdding] = useState(false);
  const soldOut = product.available_quantity === 0;
  const compact = size === "compact";

  // Quick add: the card has no variants, so load the product and add its default (or first available) option.
  async function quickAdd(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (adding || soldOut) return;
    setAdding(true);
    try {
      const detail = await qc.fetchQuery(productQuery(product.slug));
      const variant =
        detail.variants.find((v) => v.variant_id === detail.default_variant_id && v.available) ??
        detail.variants.find((v) => v.available);
      if (!variant) {
        toast.error("Out of stock", { description: OUT_OF_STOCK_MESSAGE, classNames: SOLD_OUT_TOAST_CLASSES });
        return;
      }
      const bagWasEmpty = useCart.getState().items.length === 0;
      const res = addToCart(detail, variant.variant_id, 1);
      if (!res.ok) {
        if (res.reason === "max_reached") toast.error("That's all we have", { description: "Your bag already holds the available quantity of this size." });
        else toast.error("Out of stock", { description: OUT_OF_STOCK_MESSAGE, classNames: SOLD_OUT_TOAST_CLASSES });
        return;
      }
      haptics.notificationOccurred("success");
      // First item: open the bag drawer instead of a toast.
      if (bagWasEmpty) {
        openCart();
        return;
      }
      const color = detail.colors.find((c) => c.id === variant.color_id);
      const variantSize = color?.sizes.find((z) => z.id === variant.size_id);
      toast.success(res.capped ? "Added — limited to available stock" : "Added to bag", {
        description: [detail.title, color?.name, variantSize?.label].filter(Boolean).join(" · "),
        action: { label: "View", onClick: openCart },
        duration: 4000,
        classNames: ADDED_TOAST_CLASSES,
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't add to bag");
    } finally {
      setAdding(false);
    }
  }

  const badgePill = compact
    ? "w-fit rounded-full px-1.5 py-[1px] text-[7px] font-medium uppercase tracking-[0.06em] backdrop-blur-md"
    : "w-fit rounded-full px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] backdrop-blur-md";
  // Softly tinted tile (champagne at low chroma over the muted surface) so any mockup background sits calmly.
  const tile = compact
    ? "relative block aspect-[5/4] overflow-hidden rounded-lg"
    : "relative block aspect-[4/5] overflow-hidden rounded-3xl";
  const tileStyle = { background: stageBackground(ambientOf(product)) };
  const imgWrap =
    "absolute inset-0 flex items-center justify-center p-0 transition-transform duration-500 ease-[var(--ease-silk)] group-hover:scale-[1.04]";
  const hasRating = (product.rating ?? 0) > 0;

  const photo = image ? (
    <img
      src={image}
      alt={product.title}
      loading="lazy"
      className={
        compact
          ? "relative h-full w-full scale-[0.96] object-contain drop-shadow-[0_6px_6px_rgba(0,0,0,0.08)]"
          : "relative h-full w-full scale-[1.32] object-contain drop-shadow-[0_14px_14px_rgba(0,0,0,0.14)]"
      }
    />
  ) : (
    <div className={compact ? "grid h-full w-full place-items-center px-2 text-center text-[10px] text-muted-foreground" : "grid h-full w-full place-items-center px-4 text-center text-sm text-muted-foreground"}>
      {product.title}
    </div>
  );

  // Blank products have no detail page: the card itself is the entry point and the
  // CTA opens the blank straight in the 3D studio.
  if (product.kind === "blank") {
    return (
      <div className="group flex flex-col">
        <Link to="/studio" search={{ blank: product.slug }} className={`${tile} bg-muted`} aria-label={`Customize ${product.title}`}>
          {/* Blank photos are opaque (own studio background) — fill the tile edge to edge instead of floating on a tint. */}
          {image ? (
            <img src={image} alt={product.title} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-[var(--ease-silk)] group-hover:scale-[1.04]" />
          ) : (
            <div className={imgWrap}>{photo}</div>
          )}
          <span className={compact ? "absolute bottom-1.5 right-1.5" : "absolute bottom-3 right-3"}>
            <span
              className={
                compact
                  ? "grid h-6 w-6 place-items-center rounded-full bg-foreground text-background transition-all duration-300 ease-[var(--ease-silk)] group-active:scale-95"
                  : "grid h-11 w-11 place-items-center rounded-full bg-foreground text-background transition-all duration-300 ease-[var(--ease-silk)] group-active:scale-95"
              }
              aria-hidden
            >
              <Palette className={compact ? "h-3 w-3" : "h-[18px] w-[18px]"} strokeWidth={1.5} />
            </span>
          </span>
        </Link>
        <div className={compact ? "mt-1 flex min-w-0 flex-col gap-1 px-0.5" : "mt-3 flex min-w-0 flex-col gap-2 px-1"}>
          <div className="min-w-0">
            <h3 className={compact ? "truncate text-[11px] font-medium leading-tight tracking-tight" : "truncate text-sm font-medium tracking-tight"}>{product.title}</h3>
            {!compact && <p className="mt-0.5 truncate text-xs font-normal text-muted-foreground">Customize in studio</p>}
          </div>
          {!compact && <BlankAttributes product={product} />}
          <div className="flex items-center justify-between gap-2">
            <p className={compact ? "tabular text-[11px] font-medium text-muted-foreground" : "tabular text-sm font-medium"}>{formatPrice(product.retail_price, product.currency)}</p>
            {!compact && (
              <Link
                to="/studio"
                search={{ blank: product.slug }}
                className="inline-flex h-11 items-center gap-1.5 rounded-full bg-muted px-4 text-xs font-medium transition-all duration-300 ease-[var(--ease-silk)] hover:bg-primary/10 active:scale-[0.98]"
              >
                Customize <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <Link
      to="/product/$slug"
      params={{ slug: product.slug }}
      className={
        compact
          ? "group flex flex-col rounded-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
          : "group flex flex-col rounded-3xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
      }
    >
      <div className={tile} style={tileStyle}>
        <div className={imgWrap}>{photo}</div>
        <div className={compact ? "absolute left-1.5 top-1.5 flex flex-col items-start gap-0.5" : "absolute left-3 top-3 flex flex-col items-start gap-1.5"}>
          {!compact && product.is_limited_edition && <LimitedBadge editionSize={product.edition_size} />}
          {stockBadge && (
            <Tip label={stockBadge.kind === "out" ? "Currently out of stock" : stockBadge.kind === "limited" ? "Few left in stock" : stockBadge.label}>
              <span
                className={
                  badgePill +
                  " " +
                  (stockBadge.kind === "out"
                    ? "bg-background/80 text-muted-foreground"
                    : stockBadge.kind === "limited"
                      ? "bg-background/70 text-primary-ink"
                      : "bg-background/70 text-foreground")
                }
              >
                {stockBadge.label}
              </span>
            </Tip>
          )}
        </div>
        <span className={compact ? "absolute bottom-1.5 right-1.5" : "absolute bottom-3 right-3"}>
          <button
            type="button"
            onClick={quickAdd}
            disabled={adding || soldOut}
            aria-label={`Add ${product.title} to bag`}
            className={
              compact
                ? "grid h-6 w-6 place-items-center rounded-full bg-foreground text-background transition-all duration-300 ease-[var(--ease-silk)] active:scale-95 disabled:opacity-40"
                : "grid h-11 w-11 place-items-center rounded-full bg-foreground text-background transition-all duration-300 ease-[var(--ease-silk)] active:scale-95 disabled:opacity-40"
            }
          >
            {adding ? (
              <Loader2 className={compact ? "h-3 w-3 animate-spin" : "h-[18px] w-[18px] animate-spin"} strokeWidth={1.5} />
            ) : (
              <Plus className={compact ? "h-3 w-3" : "h-[18px] w-[18px]"} strokeWidth={1.5} />
            )}
          </button>
        </span>
      </div>
      <div className={compact ? "mt-1 min-w-0 px-0.5" : "mt-3 min-w-0 px-1"}>
        <h3 className={compact ? "truncate text-[11px] font-medium leading-tight tracking-tight" : "truncate text-sm font-medium tracking-tight"}>{product.title}</h3>
        {!compact && <p className="mt-0.5 truncate text-xs font-normal text-muted-foreground">{product.store.name}</p>}
        <div className={compact ? "mt-0.5 flex items-center justify-between gap-1" : "mt-1.5 flex items-center justify-between gap-2"}>
          <p className={compact ? "tabular text-[11px] font-medium text-muted-foreground" : "tabular text-sm font-medium"}>{formatPrice(product.retail_price, product.currency)}</p>
          {hasRating && (
            <Tip label={`Average rating ${product.rating.toFixed(1)} out of 5`}>
              <span
                className={
                  compact
                    ? "tabular inline-flex items-center gap-0.5 text-[9px] text-muted-foreground"
                    : "tabular inline-flex items-center gap-0.5 text-[11px] text-muted-foreground"
                }
                aria-label={`Rated ${product.rating.toFixed(1)}`}
              >
                <Star className={compact ? "h-2.5 w-2.5 fill-gold text-gold" : "h-3 w-3 fill-gold text-gold"} strokeWidth={1.5} />
                {product.rating.toFixed(1)}
              </span>
            </Tip>
          )}
        </div>
      </div>
    </Link>
  );
}



// COMPACTED VERSION OF THE ABOVE CODE

// src/features/market/components/ProductCard.tsx

// import { useState } from "react";
// import { Link } from "@tanstack/react-router";
// import { useQueryClient } from "@tanstack/react-query";
// import { ArrowUpRight, Loader2, Palette, Plus, Star } from "lucide-react";
// import { appToast as toast } from "@/lib/toaster";
// import { haptics } from "@/shared/lib/haptics";
// import { useCart } from "../store";
// import { shortSize } from "../lib/size";
// import { useBlankOptions } from "@/shared/lib/blank-options";
// import { LimitedBadge } from "./LimitedBadge";
// import { productQuery } from "../queries";
// import { OUT_OF_STOCK_MESSAGE } from "../stock";
// import type { ProductListItem } from "../types";
// import { formatPrice } from "@/lib/format";
// import { ambientOf, stageBackground } from "../lib/ambient";
// import { ColorDot } from "@/shared/components/ColorDot";
// import { Tip } from "@/components/ui/tip";
// import { getStockBadge } from "../stock";

// // Identifies the parent page so the card can adapt its radius/layout.
// type CardPageOrigin = "catalog" | "landing" | "cart-recommendations" | "orders";

// interface Props {
//   product: ProductListItem;
//   size?: "default" | "compact" | "tall" | "wide";
//   /** Identifies the parent page to dynamically change layout styling like border radius */
//   page?: CardPageOrigin;
// }

// /** Same look as the "Added to bag" toast on the product page. */
// export const ADDED_TOAST_CLASSES = {
//   toast: "!border-border !bg-popover !text-popover-foreground",
//   title: "!text-primary-ink",
//   description: "!text-muted-foreground",
//   actionButton: "!bg-primary !text-primary-foreground",
// };
// export const SOLD_OUT_TOAST_CLASSES = {
//   toast: "!border-red-500/20 !bg-surface/80 backdrop-blur-xl",
//   title: "!text-red-500",
//   description: "!text-muted-foreground",
// };

// /** Available colours (dots) and sizes of a blank. */
// function BlankAttributes({ product }: { product: ProductListItem }) {
//   const { colors, sizes } = useBlankOptions(product.slug, { colors: product.blank_colors ?? [], sizes: product.blank_sizes ?? [] });
//   if (colors.length === 0 && sizes.length === 0) return null;
//   return (
//     <div className="space-y-1.5 text-[11px] text-muted-foreground">
//       {colors.length > 0 && (
//         <div className="flex items-center gap-1" aria-label={`${colors.length} colors`}>
//           {colors.slice(0, 5).map((c) => (
//             <ColorDot key={c.name + c.hex} hex={c.hex} size={14} title={c.name} />
//           ))}
//           {colors.length > 5 && <span className="ml-0.5 text-[10px] font-medium">+{colors.length - 5}</span>}
//         </div>
//       )}
//       {sizes.length > 0 && <p className="truncate">{[...new Set(sizes.map(shortSize))].join(" · ")}</p>}
//     </div>
//   );
// }

// export function ProductCard({ product, size = "default", page: _page }: Props) {
//   const image = product.mockup_url || product.thumbnail_url;
//   const stockBadge = getStockBadge(product);
//   const qc = useQueryClient();
//   const addToCart = useCart((s) => s.add);
//   const openCart = useCart((s) => s.openDrawer);
//   const [adding, setAdding] = useState(false);
//   const soldOut = product.available_quantity === 0;
//   const compact = size === "compact";

//   // Quick add: the card has no variants, so load the product and add its default (or first available) option.
//   async function quickAdd(e: React.MouseEvent) {
//     e.preventDefault();
//     e.stopPropagation();
//     if (adding || soldOut) return;
//     setAdding(true);
//     try {
//       const detail = await qc.fetchQuery(productQuery(product.slug));
//       const variant =
//         detail.variants.find((v) => v.variant_id === detail.default_variant_id && v.available) ??
//         detail.variants.find((v) => v.available);
//       if (!variant) {
//         toast.error("Out of stock", { description: OUT_OF_STOCK_MESSAGE, classNames: SOLD_OUT_TOAST_CLASSES });
//         return;
//       }
//       const bagWasEmpty = useCart.getState().items.length === 0;
//       const res = addToCart(detail, variant.variant_id, 1);
//       if (!res.ok) {
//         if (res.reason === "max_reached") toast.error("That's all we have", { description: "Your bag already holds the available quantity of this size." });
//         else toast.error("Out of stock", { description: OUT_OF_STOCK_MESSAGE, classNames: SOLD_OUT_TOAST_CLASSES });
//         return;
//       }
//       haptics.notificationOccurred("success");
//       // First item: open the bag drawer instead of a toast.
//       if (bagWasEmpty) {
//         openCart();
//         return;
//       }
//       const color = detail.colors.find((c) => c.id === variant.color_id);
//       const variantSize = color?.sizes.find((z) => z.id === variant.size_id);
//       toast.success(res.capped ? "Added — limited to available stock" : "Added to bag", {
//         description: [detail.title, color?.name, variantSize?.label].filter(Boolean).join(" · "),
//         action: { label: "View", onClick: openCart },
//         duration: 4000,
//         classNames: ADDED_TOAST_CLASSES,
//       });
//     } catch (err) {
//       toast.error(err instanceof Error ? err.message : "Couldn't add to bag");
//     } finally {
//       setAdding(false);
//     }
//   }

//   const tileStyle = { background: stageBackground(ambientOf(product)) };

//   // Compact horizontal mini-card layout
//   if (compact) {
//     if (product.kind === "blank") {
//       return (
//         <Link
//           to="/studio"
//           search={{ blank: product.slug }}
//           aria-label={`Customize ${product.title}`}
//           className="group flex items-center gap-2.5 rounded-xl border border-border/50 bg-surface/60 p-1.5 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
//         >
//           <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-muted">
//             {image ? (
//               <img src={image} alt={product.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]" />
//             ) : (
//               <div className="grid h-full w-full place-items-center text-[9px] text-muted-foreground">{product.title.slice(0, 2)}</div>
//             )}
//           </div>
//           <div className="min-w-0 flex-1">
//             <h3 className="truncate text-xs font-medium leading-tight tracking-tight">{product.title}</h3>
//             <p className="tabular mt-0.5 text-[11px] text-muted-foreground">{formatPrice(product.retail_price, product.currency)}</p>
//           </div>
//           <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-foreground text-background transition-transform group-active:scale-95" aria-hidden>
//             <Palette className="h-3.5 w-3.5" strokeWidth={1.5} />
//           </span>
//         </Link>
//       );
//     }

//     return (
//       <Link
//         to="/product/$slug"
//         params={{ slug: product.slug }}
//         className="group flex items-center gap-2.5 rounded-xl border border-border/50 bg-surface/60 p-1.5 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
//       >
//         <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg" style={tileStyle}>
//           {image ? (
//             <img src={image} alt={product.title} loading="lazy" className="h-full w-full scale-[1.1] object-contain transition-transform duration-300 group-hover:scale-[1.15]" />
//           ) : (
//             <div className="grid h-full w-full place-items-center text-[9px] text-muted-foreground">{product.title.slice(0, 2)}</div>
//           )}
//         </div>
//         <div className="min-w-0 flex-1">
//           <h3 className="truncate text-xs font-medium leading-tight tracking-tight">{product.title}</h3>
//           <p className="tabular mt-0.5 text-[11px] text-muted-foreground">{formatPrice(product.retail_price, product.currency)}</p>
//         </div>
//         <button
//           type="button"
//           onClick={quickAdd}
//           disabled={adding || soldOut}
//           aria-label={`Add ${product.title} to bag`}
//           className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-foreground text-background transition-transform active:scale-95 disabled:opacity-40"
//         >
//           {adding ? <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} /> : <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />}
//         </button>
//       </Link>
//     );
//   }

//   const badgePill =
//     "w-fit rounded-full px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] backdrop-blur-md";
//   // Softly tinted tile (champagne at low chroma over the muted surface) so any mockup background sits calmly.
//   const tile = "relative block aspect-[4/5] overflow-hidden rounded-3xl";
//   const imgWrap =
//     "absolute inset-0 flex items-center justify-center p-0 transition-transform duration-500 ease-[var(--ease-silk)] group-hover:scale-[1.04]";
//   const hasRating = (product.rating ?? 0) > 0;

//   const photo = image ? (
//     <img src={image} alt={product.title} loading="lazy" className="relative h-full w-full scale-[1.32] object-contain drop-shadow-[0_14px_14px_rgba(0,0,0,0.14)]" />
//   ) : (
//     <div className="grid h-full w-full place-items-center px-4 text-center text-sm text-muted-foreground">{product.title}</div>
//   );

//   // Blank products have no detail page: the card itself is the entry point and the
//   // CTA opens the blank straight in the 3D studio.
//   if (product.kind === "blank") {
//     return (
//       <div className="group flex flex-col">
//         <Link to="/studio" search={{ blank: product.slug }} className={`${tile} bg-muted`} aria-label={`Customize ${product.title}`}>
//           {/* Blank photos are opaque (own studio background) — fill the tile edge to edge instead of floating on a tint. */}
//           {image ? (
//             <img src={image} alt={product.title} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-[var(--ease-silk)] group-hover:scale-[1.04]" />
//           ) : (
//             <div className={imgWrap}>{photo}</div>
//           )}
//           <span className="absolute bottom-3 right-3">
//             <span className="grid h-11 w-11 place-items-center rounded-full bg-foreground text-background transition-all duration-300 ease-[var(--ease-silk)] group-active:scale-95" aria-hidden>
//               <Palette className="h-[18px] w-[18px]" strokeWidth={1.5} />
//             </span>
//           </span>
//         </Link>
//         <div className="mt-3 flex min-w-0 flex-col gap-2 px-1">
//           <div className="min-w-0">
//             <h3 className="truncate text-sm font-medium tracking-tight">{product.title}</h3>
//             <p className="mt-0.5 truncate text-xs font-normal text-muted-foreground">Customize in studio</p>
//           </div>
//           <BlankAttributes product={product} />
//           <div className="flex items-center justify-between gap-2">
//             <p className="tabular text-sm font-medium">{formatPrice(product.retail_price, product.currency)}</p>
//             <Link
//               to="/studio"
//               search={{ blank: product.slug }}
//               className="inline-flex h-11 items-center gap-1.5 rounded-full bg-muted px-4 text-xs font-medium transition-all duration-300 ease-[var(--ease-silk)] hover:bg-primary/10 active:scale-[0.98]"
//             >
//               Customize <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
//             </Link>
//           </div>
//         </div>
//       </div>
//     );
//   }

//   return (
//     <Link
//       to="/product/$slug"
//       params={{ slug: product.slug }}
//       className="group flex flex-col rounded-3xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
//     >
//       <div className={tile} style={tileStyle}>
//         <div className={imgWrap}>{photo}</div>
//         <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
//           {product.is_limited_edition && <LimitedBadge editionSize={product.edition_size} />}
//           {stockBadge && (
//             <Tip label={stockBadge.kind === "out" ? "Currently out of stock" : stockBadge.kind === "limited" ? "Few left in stock" : stockBadge.label}>
//               <span
//                 className={
//                   badgePill +
//                   " " +
//                   (stockBadge.kind === "out"
//                     ? "bg-background/80 text-muted-foreground"
//                     : stockBadge.kind === "limited"
//                       ? "bg-background/70 text-primary-ink"
//                       : "bg-background/70 text-foreground")
//                 }
//               >
//                 {stockBadge.label}
//               </span>
//             </Tip>
//           )}
//         </div>
//         <span className="absolute bottom-3 right-3">
//           <button
//             type="button"
//             onClick={quickAdd}
//             disabled={adding || soldOut}
//             aria-label={`Add ${product.title} to bag`}
//             className="grid h-11 w-11 place-items-center rounded-full bg-foreground text-background transition-all duration-300 ease-[var(--ease-silk)] active:scale-95 disabled:opacity-40"
//           >
//             {adding ? <Loader2 className="h-[18px] w-[18px] animate-spin" strokeWidth={1.5} /> : <Plus className="h-[18px] w-[18px]" strokeWidth={1.5} />}
//           </button>
//         </span>
//       </div>
//       <div className="mt-3 min-w-0 px-1">
//         <h3 className="truncate text-sm font-medium tracking-tight">{product.title}</h3>
//         <p className="mt-0.5 truncate text-xs font-normal text-muted-foreground">{product.store.name}</p>
//         <div className="mt-1.5 flex items-center justify-between gap-2">
//           <p className="tabular text-sm font-medium">{formatPrice(product.retail_price, product.currency)}</p>
//           {hasRating && (
//             <Tip label={`Average rating ${product.rating.toFixed(1)} out of 5`}>
//               <span className="tabular inline-flex items-center gap-0.5 text-[11px] text-muted-foreground" aria-label={`Rated ${product.rating.toFixed(1)}`}>
//                 <Star className="h-3 w-3 fill-gold text-gold" strokeWidth={1.5} />
//                 {product.rating.toFixed(1)}
//               </span>
//             </Tip>
//           )}
//         </div>
//       </div>
//     </Link>
//   );
// }