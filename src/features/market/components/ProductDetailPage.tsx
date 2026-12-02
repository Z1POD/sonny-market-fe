// src/features/market/components/ProductDetailPage.tsx

"use client";

import { useMemo, useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Box, Check, ChevronDown, ChevronLeft, ChevronRight, Eye, Image as ImageIcon, Loader2, Minus, MoreHorizontal, Palette, Plus, Share2, ShoppingBag, Star, TrendingUp } from "lucide-react";
import { appToast as toast } from "@/lib/toaster";
import { useCart } from "../store";
import { formatPrice } from "@/lib/format";
import { OUT_OF_STOCK_MESSAGE } from "../stock";
import { findVariant, mockupsForColor } from "../contract";
import type { ProductDetail, ProductDetailParams } from "../api";
import { productQuery } from "../queries";
import { ProductCard, ADDED_TOAST_CLASSES, SOLD_OUT_TOAST_CLASSES } from "./ProductCard";
import { LimitedBadge } from "./LimitedBadge";
import { ProductViewer3D } from "./ProductViewer3D";
import { ambientOf, stageBackground, onColor } from "../lib/ambient";
import { ColorDot } from "@/shared/components/ColorDot";
import { Tip } from "@/components/ui/tip";
import { BrandLoader } from "@/components/ui/loader";
import { haptics } from "@/shared/lib/haptics";
import { getStoredToken } from "@/shared/api/client";

export function ProductDetailPage({
  slug,
  attribution,
}: {
  slug: string;
  /** Coupon code + ref/UTM lifted off the URL by the route — forwarded
   *  straight through to the API call, see productSearch.ts. */
  attribution?: ProductDetailParams;
}) {
  const { data: product, isLoading, isError } = useQuery(productQuery(slug, attribution));
  const addToCart = useCart((s) => s.add);
  const openCart = useCart((s) => s.openDrawer);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[1200px] lg:grid lg:grid-cols-[1.2fr_1fr] lg:gap-12 lg:px-10 lg:pt-16" aria-busy="true">
        <div className="h-[62dvh] animate-pulse bg-muted lg:h-[82dvh] lg:rounded-3xl" />
        <div className="relative z-10 -mt-8 space-y-4 rounded-t-[36px] bg-background px-5 pt-6 lg:mt-0 lg:px-0">
          <div className="h-8 w-2/3 animate-pulse rounded-2xl bg-muted" />
          <div className="h-12 animate-pulse rounded-2xl bg-muted" />
          <div className="h-11 w-1/2 animate-pulse rounded-full bg-muted" />
          <div className="h-20 animate-pulse rounded-3xl bg-muted" />
          <div className="flex justify-center pt-4"><BrandLoader size="md" /></div>
        </div>
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="mx-auto max-w-md px-5 py-28 text-center">
        <h1 className="silk-display text-4xl tracking-tight">Product not found</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          This piece may have been removed or is no longer available.
        </p>
        <Link
          to="/marketplace"
          className="mt-8 inline-flex h-11 items-center rounded-full bg-muted px-6 text-sm font-medium transition-all duration-300 ease-[var(--ease-silk)] hover:bg-muted/70 active:scale-[0.98]"
        >
          Back to marketplace
        </Link>
      </div>
    );
  }

  return <ProductDetailContent product={product} addToCart={addToCart} openCart={openCart} />;
}

const compact = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "")}k` : String(n));
const LOW_STOCK = 5;

/** Frontend-assumed optional fields (see /tmp/n/notes/product-stage.md). */
type DetailExt = ProductDetail & {
  rating?: number | null;
  review_count?: number | null;
  details: ProductDetail["details"] & { print_area_cm?: string; print_area_percent?: number };
};


/** Round, translucent control floating over the stage. */
const floatBtnBase =
  "backdrop-blur-xl grid h-11 w-11 place-items-center rounded-full transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15";
const safeTop = "top-[calc(var(--tg-safe-area-top,0px)+0.75rem)] lg:top-4";

function Ring({ progress, value, label }: { progress: number; value: string; label: string; tip?: string }) {
  const r = 17;
  const c = 2 * Math.PI * r;
  const p = Math.max(0.06, Math.min(1, progress));
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <svg viewBox="0 0 44 44" className="h-11 w-11 shrink-0 -rotate-90" aria-hidden>
        <circle cx="22" cy="22" r={r} fill="none" strokeWidth="4" className="stroke-muted" />
        <circle cx="22" cy="22" r={r} fill="none" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${c * p} ${c}`} className="stroke-primary" />
      </svg>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium tracking-tight tabular">{value}</p>
        <p className="truncate text-xs text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

function ProductDetailContent({
  product: baseProduct,
  addToCart,
  openCart,
}: {
  product: ProductDetail;
  addToCart: ReturnType<typeof useCart.getState>["add"];
  openCart: () => void;
}) {
  const product = baseProduct as DetailExt;
  // Opening state: the colour / size of the suggested variant (the mapper already puts that colour first).
  const initialColor = product.colors.find((c) => c.available) ?? product.colors[0];
  const initialSize =
    initialColor?.sizes.find((z) => z.id === product.variants.find((v) => v.variant_id === product.default_variant_id)?.size_id && z.available) ??
    initialColor?.sizes.find((z) => z.available);

  const [colorId, setColorId] = useState(initialColor?.id ?? "");
  const [sizeId, setSizeId] = useState(initialSize?.id ?? "");
  const [qty, setQty] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  const [imageDirection, setImageDirection] = useState(1);
  const [isAdded, setIsAdded] = useState(false);
  // 3D / photo toggle — offered only when the product ships a 3D bundle (`viewer_3d`).
  const [is3D, setIs3D] = useState(false);
  const [viewerLoading, setViewerLoading] = useState(true);
  const has3D = !!product.viewer3d;
  const cartCount = useCart((s) => s.items.reduce((n, i) => n + i.quantity, 0));

  const color = product.colors.find((c) => c.id === colorId) ?? initialColor;
  const sizes = color?.sizes ?? [];
  const variant = color && sizeId ? findVariant(product, color.id, sizeId) : undefined;
  const soldOutAll = !product.colors.some((c) => c.available);

  // Photos follow the colour: that colour's mockups (+ colour-agnostic ones).
  const gallery = useMemo(() => {
    const list = mockupsForColor(product.mockups, color?.id).map((m) => ({ url: m.url, thumb: m.thumbnail_url, label: m.label }));
    return list.length ? list : [{ url: product.thumbnail_url, thumb: product.thumbnail_url, label: "" }];
  }, [product.mockups, product.thumbnail_url, color?.id]);

  // Re-arm the loading overlay each time the 3D view (re)opens — its Canvas unmounts with it.
  useEffect(() => {
    if (is3D) setViewerLoading(true);
  }, [is3D]);

  const unitPrice = variant?.price ?? product.pricing.retail_price;
  const maxQty = Math.max(1, Math.min(10, variant?.stock_quantity ?? 10));
  const lowStock = variant?.available && variant.stock_quantity != null && variant.stock_quantity <= LOW_STOCK ? variant.stock_quantity : null;
  const canBuy = !!variant?.available;
  const total = (Number(unitPrice) || 0) * qty;

  // Ambient stage: the product's scene background colour (transparent mockups sit on it); champagne when unknown.
  const ambient = ambientOf(product);
  const stageBg = stageBackground(ambient);
  // Readable foreground over the stage: white on dark scenes, ink on light ones, theme tokens for the neutral fallback.
  const tone = ambient ? onColor(ambient) : null;
  const stageFg = tone === "dark" ? "text-white" : tone === "light" ? "text-neutral-900" : "text-foreground";
  const stageWash = tone === "dark" ? "bg-white/15" : tone === "light" ? "bg-black/5" : "bg-background/70";
  const dotOn = tone === "dark" ? "bg-white" : tone === "light" ? "bg-neutral-900" : "bg-foreground";
  const dotOff = tone === "dark" ? "bg-white/30" : tone === "light" ? "bg-black/25" : "bg-foreground/30";
  const floatBtn = `${floatBtnBase} ${stageWash} ${stageFg}`;
  const floatPill = `${stageWash} ${stageFg} backdrop-blur-xl`;

  const goToImage = (index: number) => {
    if (index < 0 || index >= gallery.length || index === activeImage) return;
    setImageDirection(index > activeImage ? 1 : -1);
    setActiveImage(index);
  };

  const onPickColor = (id: string) => {
    const next = product.colors.find((c) => c.id === id);
    if (!next || !next.available || id === colorId) return;
    haptics.impactOccurred("light");
    setColorId(id);
    // Keep the chosen size when this colour has it; otherwise the first size that can be bought.
    const keep = next.sizes.find((z) => z.id === sizeId && z.available);
    setSizeId((keep ?? next.sizes.find((z) => z.available))?.id ?? "");
    setActiveImage(0);
    setImageDirection(1);
    setQty(1);
  };

  const onPickSize = (id: string) => {
    const z = sizes.find((x) => x.id === id);
    if (!z?.available) return;
    haptics.impactOccurred("light");
    setSizeId(id);
    setQty(1);
  };

  const soldOutToast = () =>
    toast.error("Out of stock", {
      description: OUT_OF_STOCK_MESSAGE,
      classNames: SOLD_OUT_TOAST_CLASSES,
    });

  const onAdd = () => {
    if (!color || !variant || !canBuy) {
      if (soldOutAll || (variant && !variant.available)) soldOutToast();
      else toast.error("Choose a size first");
      return;
    }
    const bagWasEmpty = useCart.getState().items.length === 0;
    const res = addToCart(product, variant.variant_id, qty);
    if (!res.ok) {
      if (res.reason === "max_reached") toast.error("That's all we have", { description: "Your bag already holds the available quantity of this size." });
      else soldOutToast();
      return;
    }
    haptics.notificationOccurred("success");
    if (bagWasEmpty) {
      // First item: open the bag drawer, no toast.
      openCart();
    } else {
      toast.success(res.capped ? "Added — limited to available stock" : "Added to bag", {
        description: `${product.title} · ${color.name} · ${sizes.find((z) => z.id === sizeId)?.label ?? ""}`,
        action: { label: "View", onClick: openCart },
        duration: 4000,
        classNames: ADDED_TOAST_CLASSES,
      });
    }
    setIsAdded(true);
    setTimeout(() => setIsAdded(false), 2000);
  };
  const navigate = useNavigate();

  const onBack = () => {
    haptics.impactOccurred("light");
    if (typeof window !== "undefined" && window.history.length > 1) window.history.back();
    else navigate({ to: "/marketplace" });
  };

  // "Customize It Yourself": open the design's underlying blank in the 3D studio. `from`
  // records the published product so the saved design is linked to it
  // (`derived_from_published_product_id`).
  const blankSlug = product.blank_slug || null;
  // Only creators who enabled "customization on top" let buyers personalize their design.
  const canPersonalize = !!blankSlug && product.allows_customization_on_top;
  const onCustomize = () => {
    if (!blankSlug || !canPersonalize) return;
    haptics.impactOccurred("light");
    const search = { blank: blankSlug, from: product.slug, ...(color?.hex ? { color: color.hex } : {}) };
    // The studio is a signed-in surface; send guests to log in and bring them back.
    if (!getStoredToken()) {
      const qs = new URLSearchParams(search).toString();
      navigate({ to: "/login", search: { redirect: `/studio?${qs}` } });
      return;
    }
    navigate({ to: "/studio", search });
  };

  const onShare = async () => {
    haptics.impactOccurred("light");
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({ title: product.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      /* share dismissed */
    }
  };

  const swatches = (floating: boolean) => (
    <div className="flex flex-wrap items-center gap-1">
      {product.colors.map((c) => (
        <button
          key={c.id}
          type="button"
          title={c.available ? c.name : `${c.name} — sold out`}
          aria-label={c.name}
          aria-pressed={colorId === c.id}
          disabled={!c.available}
          onClick={() => onPickColor(c.id)}
          className={`relative grid ${floating ? "h-9 w-9" : "h-11 w-11"} place-items-center rounded-full transition-all duration-300 ease-[var(--ease-silk)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-40 ${
            colorId === c.id ? "ring-2 ring-foreground" : ""
          }`}
        >
          <span className="relative block">
            <ColorDot hex={c.hex} size={floating ? 24 : 32} />
            {!c.available && <span className="absolute left-1/2 top-1/2 h-px w-[140%] -translate-x-1/2 -translate-y-1/2 -rotate-45 bg-foreground/70" />}
          </span>
        </button>
      ))}
    </div>
  );

  const sizeLabel = sizes.find((z) => z.id === sizeId)?.label;
  const priceText = formatPrice(total, product.pricing.currency);
  const ctaLabel =
    soldOutAll || (variant && !variant.available) ? (
      "Out of stock"
    ) : !variant ? (
      "Select a size"
    ) : isAdded ? (
      <>
        <Check className="h-[18px] w-[18px]" strokeWidth={1.5} /> Added
      </>
    ) : (
      <>
        Add to bag <span className="opacity-50">·</span> <span className="tabular">{priceText}</span>
      </>
    );
  const ctaClass = `flex h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 ${
    !canBuy ? "cursor-not-allowed bg-muted text-muted-foreground" : isAdded ? "bg-emerald/15 text-emerald" : "bg-foreground text-background"
  }`;
  const stepBtn = "grid h-11 w-11 place-items-center rounded-full transition-all duration-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 active:scale-[0.96] disabled:opacity-30";
  const purchaseBar = (
    <div className="flex items-center gap-3">
      <div className="flex shrink-0 items-center gap-1">
        <Tip label="Decrease quantity"><button type="button" aria-label="Decrease quantity" disabled={qty <= 1} onClick={() => setQty((q) => Math.max(1, q - 1))} className={`${stepBtn} text-foreground`}>
          <Minus className="h-[18px] w-[18px]" strokeWidth={1.5} />
        </button></Tip>
        <span className="w-6 text-center text-base font-medium tabular" aria-live="polite">{qty}</span>
        <Tip label="Increase quantity"><button type="button" aria-label="Increase quantity" disabled={!canBuy || qty >= maxQty} onClick={() => setQty((q) => Math.min(maxQty, q + 1))} className={`${stepBtn} bg-foreground text-background`}>
          <Plus className="h-[18px] w-[18px]" strokeWidth={1.5} />
        </button></Tip>
      </div>
      <button
        onClick={onAdd}
        disabled={isAdded}
        title={!canBuy && (soldOutAll || variant) ? OUT_OF_STOCK_MESSAGE : undefined}
        aria-disabled={!canBuy}
        className={ctaClass}
      >
        {ctaLabel}
      </button>
    </div>
  );

  // Ring stats — each hidden when its datum is missing.
  const d = product.details;
  const rings: { progress: number; value: string; label: string; tip: string }[] = [];
  if (d.weight_grams) rings.push({ progress: d.weight_grams / 400, value: `${d.weight_grams} g`, label: "Fabric GSM", tip: "Fabric weight in grams per square metre — heavier feels more substantial" });
  if (d.print_area_percent) rings.push({ progress: d.print_area_percent / 100, value: `${Math.round(d.print_area_percent)}%`, label: "Print area", tip: "Share of the garment covered by the print" });
  else if (d.print_area_cm) rings.push({ progress: 0.55, value: d.print_area_cm, label: "Print area", tip: "Size of the printed artwork" });

  const rating = typeof product.rating === "number" && product.rating > 0 ? product.rating : null;

  return (
    <div className="relative pb-32 lg:pb-0">
      <div className="mx-auto grid max-w-[1200px] lg:grid-cols-[1.2fr_1fr] lg:items-start lg:gap-12 lg:px-10 lg:pt-16">
        {/* Stage — extends to the very top, under the floating buttons */}
        <div className="lg:sticky lg:top-6">
          <div
            className="animate-silk-rise relative h-[62dvh] max-h-[760px] min-h-[400px] w-full overflow-hidden lg:h-[82dvh] lg:max-h-none lg:rounded-3xl"
            style={{ background: stageBg }}
          >
            {is3D && product.viewer3d ? (
              <div className="relative h-full w-full">
                <ProductViewer3D
                  background={stageBg}
                  viewer={product.viewer3d}
                  colorHex={color?.hex ?? "#ffffff"}
                  onLoadingChange={setViewerLoading}
                  onError={() => {
                    setIs3D(false);
                    toast.error("3D preview isn't available on this device");
                  }}
                />
                {viewerLoading && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/60 backdrop-blur-sm">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" strokeWidth={1.5} />
                    <p className="text-xs text-muted-foreground">Loading 3D preview…</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="relative h-full w-full overflow-hidden" data-no-swipe>
                <AnimatePresence initial={false} custom={imageDirection} mode="popLayout">
                  <motion.img
                    key={activeImage}
                    src={gallery[activeImage]?.url}
                    alt={product.title}
                    custom={imageDirection}
                    variants={{
                      enter: (dir: number) => ({ x: dir > 0 ? "100%" : "-100%", opacity: 0 }),
                      center: { x: 0, opacity: 1 },
                      exit: (dir: number) => ({ x: dir > 0 ? "-100%" : "100%", opacity: 0 }),
                    }}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ type: "spring", stiffness: 300, damping: 32 }}
                    drag={gallery.length > 1 ? "x" : false}
                    dragConstraints={{ left: 0, right: 0 }}
                    dragElastic={0.6}
                    onDragEnd={(_, info) => {
                      const threshold = 60;
                      if (info.offset.x < -threshold) goToImage(activeImage + 1);
                      else if (info.offset.x > threshold) goToImage(activeImage - 1);
                    }}
                    className="absolute inset-0 h-full w-full cursor-grab object-contain px-6 pb-12 pt-16 drop-shadow-[0_18px_20px_rgba(0,0,0,0.14)] active:cursor-grabbing lg:p-10"
                  />
                </AnimatePresence>
                {/* soft ground shadow */}
                <div className="pointer-events-none absolute inset-x-[22%] bottom-9 h-5 rounded-[50%] bg-foreground/10 blur-xl" />
              </div>
            )}

            {/* floating round controls */}
            <div className={`absolute left-4 z-20 flex items-center gap-2 ${safeTop}`}>
              <Tip label="Back" side="bottom"><button type="button" aria-label="Back" onClick={onBack} className={floatBtn}>
                <ChevronLeft className="h-5 w-5" strokeWidth={1.5} />
              </button></Tip>
              {product.is_limited_edition && <LimitedBadge editionSize={product.edition_size} className="h-9 min-w-9 px-3 text-xs" />}
            </div>
            <div className={`absolute right-4 z-20 flex items-start gap-2 ${safeTop}`}>
              <Tip label="Share this piece" side="bottom"><button type="button" aria-label="Share" onClick={onShare} className={floatBtn}>
                <Share2 className="h-[18px] w-[18px]" strokeWidth={1.5} />
              </button></Tip>
              {canPersonalize && <PersonalizeMenu onPersonalize={onCustomize} btnClass={floatBtn} />}
              <Tip label="Open bag" side="bottom"><button type="button" aria-label={`Bag, ${cartCount} items`} onClick={openCart} className={`${floatBtn} relative`}>
                <ShoppingBag className="h-[18px] w-[18px]" strokeWidth={1.5} />
                {cartCount > 0 && <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-gold" />}
              </button></Tip>
            </div>

            {(soldOutAll || lowStock != null) && (
              <Tip label={soldOutAll ? OUT_OF_STOCK_MESSAGE : "Low stock — selected size is almost gone"} className="absolute bottom-12 left-4 lg:bottom-5">
                <span
                  title={soldOutAll ? OUT_OF_STOCK_MESSAGE : undefined}
                  className={
                    "rounded-full bg-background/80 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.14em] backdrop-blur-xl " +
                    (soldOutAll ? "text-destructive" : "text-foreground")
                  }
                >
                  {soldOutAll ? "Sold out" : `Only ${lowStock} left`}
                </span>
              </Tip>
            )}

            {is3D && !viewerLoading && product.colors.length > 1 && (
              <div className="absolute inset-x-0 bottom-14 flex justify-center lg:bottom-5">
                <div className="rounded-full bg-background/70 px-3 py-1 backdrop-blur-xl">{swatches(true)}</div>
              </div>
            )}

            {has3D && (
              <Tip label={is3D ? "Back to photos" : "Spin the product in 3D"} className="absolute bottom-12 right-4 lg:bottom-5">
              <button
                onClick={() => {
                  haptics.impactOccurred("light");
                  setIs3D((v) => !v);
                }}
                aria-pressed={is3D}
                className={`inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-xs font-medium ${floatPill} transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15`}
              >
                {is3D ? (
                  <>
                    <ImageIcon className="h-[18px] w-[18px]" strokeWidth={1.5} /> Photos
                  </>
                ) : (
                  <>
                    <Box className="h-[18px] w-[18px]" strokeWidth={1.5} /> 3D view
                  </>
                )}
              </button>
              </Tip>
            )}

            {!is3D && gallery.length > 1 && (
              <div className="absolute inset-x-0 bottom-11 flex justify-center gap-1 lg:hidden">
                {gallery.map((_, i) => (
                  <button key={i} onClick={() => goToImage(i)} aria-label={`Image ${i + 1}`} className="grid h-6 place-items-center px-1">
                    <span className={`block h-1 rounded-full transition-all duration-300 ease-[var(--ease-silk)] ${i === activeImage ? `w-6 ${dotOn}` : `w-1.5 ${dotOff}`}`} />
                  </button>
                ))}
              </div>
            )}
          </div>

          {gallery.length > 1 && (
            <div className="no-scrollbar mt-4 hidden gap-2 overflow-x-auto lg:flex">
              {gallery.map((g, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setIs3D(false);
                    goToImage(i);
                  }}
                  aria-label={g.label || `Image ${i + 1}`}
                  style={{ background: stageBg }}
                  className={`h-16 w-16 shrink-0 overflow-hidden rounded-2xl transition-all duration-300 ease-[var(--ease-silk)] ${
                    i === activeImage && !is3D ? "ring-2 ring-foreground" : "opacity-70 hover:opacity-100"
                  }`}
                >
                  <img src={g.thumb} alt={g.label} loading="lazy" className="h-full w-full object-contain" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Sheet — overlaps the stage on mobile, sticky purchase panel on desktop */}
        <div
          className="animate-silk-rise relative z-10 -mt-8 space-y-7 rounded-t-[36px] bg-background px-5 pt-7 lg:sticky lg:top-6 lg:mt-0 lg:rounded-none lg:px-0 lg:pt-2"
          style={{ animationDelay: "60ms" }}
        >
          <div>
            <div className="flex items-start justify-between gap-4">
              <h1 className="text-[28px] font-medium leading-tight tracking-tight lg:text-[34px]">{product.title}</h1>
              {rating != null && (
                <Tip label={`Average rating ${rating.toFixed(1)} out of 5${product.review_count ? ` from ${product.review_count} reviews` : ""}`} className="mt-2 shrink-0">
                  <p className="inline-flex items-center gap-1 text-sm font-medium tabular">
                    <Star className="h-3.5 w-3.5 fill-gold text-gold" strokeWidth={1.5} />
                    {rating.toFixed(1)}
                    {product.review_count ? <span className="font-normal text-muted-foreground">({compact(product.review_count)})</span> : null}
                  </p>
                </Tip>
              )}
            </div>
            <Link
              to="/store/$storeId"
              params={{ storeId: product.store.slug }}
              onClick={() => haptics.impactOccurred("light")}
              className="group mt-1 inline-flex min-h-[44px] items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              by <span className="font-medium text-foreground">{product.store.name}</span>
              <ChevronRight className="h-3.5 w-3.5 opacity-60 transition-transform duration-300 group-hover:translate-x-0.5" strokeWidth={1.5} />
            </Link>
            {product.description && <p className="mt-1 line-clamp-2 text-sm font-normal leading-relaxed text-muted-foreground lg:line-clamp-none">{product.description}</p>}
            {(product.stats.view_count > 0 || product.stats.sold_quantity > 0) && (
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                {product.stats.view_count > 0 && (
                  <Tip label={`${product.stats.view_count.toLocaleString()} views`}><span className="inline-flex items-center gap-1.5">
                    <Eye className="h-3.5 w-3.5" strokeWidth={1.5} /> {compact(product.stats.view_count)} {product.stats.view_count === 1 ? "view" : "views"}
                  </span></Tip>
                )}
                {product.stats.sold_quantity > 0 && (
                  <Tip label="Total units sold"><span className="inline-flex items-center gap-1.5">
                    <TrendingUp className="h-3.5 w-3.5" strokeWidth={1.5} /> {compact(product.stats.sold_quantity)} sold
                  </span></Tip>
                )}
              </div>
            )}
          </div>

          {sizes.length > 0 && (
            <section className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-medium">Size</p>
                <p className="text-xs text-muted-foreground">
                  {lowStock != null ? `Only ${lowStock} left` : sizeLabel ?? "Select"}
                </p>
              </div>
              <div role="group" aria-label="Size" className="no-scrollbar flex max-w-[70%] gap-1 overflow-x-auto">
                {sizes.map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    disabled={!z.available}
                    aria-pressed={sizeId === z.id}
                    title={z.available ? undefined : "Sold out"}
                    onClick={() => onPickSize(z.id)}
                    className={`h-11 min-w-11 shrink-0 rounded-full px-3.5 text-sm transition-all duration-300 ease-[var(--ease-silk)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 active:scale-[0.98] disabled:cursor-not-allowed disabled:text-muted-foreground/50 disabled:line-through ${
                      sizeId === z.id ? "bg-foreground font-medium text-background" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {z.label}
                  </button>
                ))}
              </div>
            </section>
          )}

          {product.colors.length > 0 && (
            <section className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-medium">Colour</p>
                <p className="truncate text-xs text-muted-foreground">{color?.name}</p>
              </div>
              {swatches(false)}
            </section>
          )}

          {rings.length > 0 && (
            <section className="grid grid-cols-3 gap-2" aria-label="Key facts">
              {rings.map((r) => (
                <Tip key={r.label} label={r.tip} className="min-w-0"><Ring {...r} /></Tip>
              ))}
            </section>
          )}

          {/* Desktop: sticky inline purchase panel. Mobile: pinned bar below. */}
          <div className="hidden lg:sticky lg:bottom-6 lg:z-20 lg:block">
            <div className="silk-bar rounded-full p-2 pl-4">{purchaseBar}</div>
          </div>

          <ProductDetailsTable product={product} />
        </div>
      </div>

      {/* Mobile pinned CTA bar */}
      <div className="silk-bar fixed inset-x-0 bottom-0 z-30 border-t border-border px-5 pb-[max(env(safe-area-inset-bottom),var(--tg-safe-area-bottom,0px),1rem)] pt-3 lg:hidden">
        <div className="mx-auto max-w-xl">{purchaseBar}</div>
      </div>

      {product.related_products.length > 0 && (
        <section className="mx-auto max-w-[1200px] px-5 pb-12 pt-16 lg:px-10">
          <div className="mb-6 flex items-end justify-between">
            <h2 className="silk-display text-[32px] leading-none tracking-tight">You might also like</h2>
            <button
              onClick={() => navigate({ to: "/marketplace", hash: "shop-all" })}
              className="inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-sm text-muted-foreground bg-muted transition-all duration-300 ease-[var(--ease-silk)] hover:text-foreground active:scale-[0.98]"
            >
              See more <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {product.related_products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function ProductDetailsTable({ product }: { product: ProductDetail }) {
  const info = product.details;
  const rows: { label: string; value: string }[] = [];
  if (info.name) rows.push({ label: "Style", value: info.name });
  if (info.brand) rows.push({ label: "Brand", value: info.brand });
  if (info.fit) rows.push({ label: "Fit", value: info.fit });
  if (info.material) rows.push({ label: "Material", value: info.material });
  if (info.weight_grams) rows.push({ label: "Fabric weight", value: `${info.weight_grams} g` });
  if (info.care_instructions) rows.push({ label: "Care", value: info.care_instructions });

  if (rows.length === 0 && product.tags.length === 0) return null;

  return (
    <section>
      <details className="group border-t border-border">
        <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between [&::-webkit-details-marker]:hidden">
          <span className="silk-eyebrow">Details</span>
          <ChevronDown className="h-[18px] w-[18px] text-muted-foreground transition-transform duration-300 group-open:rotate-180" strokeWidth={1.5} />
        </summary>
        {rows.length > 0 && (
          <dl className="pb-4">
            {rows.map((row) => (
              <div key={row.label} className="flex gap-6 py-2.5 text-sm">
                <dt className="w-[36%] shrink-0 font-normal text-muted-foreground">{row.label}</dt>
                <dd className="font-normal text-foreground">{row.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {product.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 pb-5">
            {product.tags.map((tag) => (
              <span key={tag} className="rounded-full bg-muted px-3 py-1 text-[11px] uppercase tracking-[0.1em] text-muted-foreground">
                {tag}
              </span>
            ))}
          </div>
        )}
      </details>
      <div className="border-t border-border" />
    </section>
  );
}

/**
 * Secondary action, kept out of the main decision path: the page's one primary action is "Add to bag".
 * A "⋯" button on the image opens a one-item menu for buyers who want to make the design their own.
 */
function PersonalizeMenu({ onPersonalize, btnClass }: { onPersonalize: () => void; btnClass: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent) { if (e.key === "Escape") setOpen(false); return; }
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <Tip label="More options" side="bottom"><button
        type="button"
        aria-label="More options"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => { haptics.impactOccurred("light"); setOpen((v) => !v); }}
        className={btnClass}
      >
        <MoreHorizontal className="h-5 w-5" strokeWidth={1.5} />
      </button></Tip>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-12 w-60 overflow-hidden rounded-3xl bg-card p-1.5 silk-card"
        >
          <button
            role="menuitem"
            autoFocus
            onClick={() => { setOpen(false); onPersonalize(); }}
            className="flex w-full items-start gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
          >
            <Palette className="mt-0.5 h-4 w-4 shrink-0 text-primary-ink" strokeWidth={1.5} />
            <span>
              <span className="block text-sm font-medium">Personalize this design</span>
              <span className="block text-xs text-muted-foreground">Add your own artwork in the 3D studio</span>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
