// src/features/market/components/MarketplacePage.tsx

"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
} from "react";
import { Link, Navigate, useNavigate, useSearch } from "@tanstack/react-router";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, ChevronDown, ChevronLeft, ChevronRight, Heart, Loader2, Palette, Search, Store } from "lucide-react";
import { useSearchSheet } from "@/features/market/searchStore";
import { Tip } from "@/components/ui/tip";
import { ColorDot } from "@/shared/components/ColorDot";
import { formatPrice } from "@/lib/format";
import { haptics } from "@/shared/lib/haptics";
import { blanksInfiniteQuery, categoriesQuery, homepageQuery, productsInfiniteQuery } from "../queries";
import { LimitedBadge } from "./LimitedBadge";
import { SearchSuggestions } from "./SearchSuggestions";
import { ProductCard } from "./ProductCard";
import { fitImage, sizedImage } from "../lib/cloudinary";
import { warmViewerWhenIdle } from "../lib/warm3d";
import { getStockBadge } from "../stock";
import { shortSize } from "../lib/size";
import { ambientOf, stageBackground, onColor, setHeroTone } from "../lib/ambient";
import type { ProductListItem, ProductListParams } from "../types";

type MarketSearch = {
  q?: string;
  category?: string;
  store?: string;
  blank?: string;
  sort?: ProductListParams["sort"];
};

export function MarketplacePage() {
  const search = useSearch({ strict: false }) as MarketSearch;
  const navigate = useNavigate();
  const openSearch = useSearchSheet((s) => s.setOpen);

  const { data: homepage, isLoading: isHomepageLoading } = useQuery(homepageQuery());

  const filters: Omit<ProductListParams, "page"> = useMemo(
    () => ({
      q: search.q || undefined,
      category: search.category || undefined,
      store: search.store || undefined,
      blank: search.blank || undefined,
      sort: search.sort || "popular",
      page_size: 12,
    }),
    [search.q, search.category, search.store, search.blank, search.sort],
  );

  const isFiltered = Boolean(search.q || search.category || search.store || search.blank);

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } = useInfiniteQuery(
    productsInfiniteQuery(filters),
  );

  const { data: categories } = useQuery(categoriesQuery());
  // Blank products: the "Make your own" catalog. Cards on it open the 3D studio directly.
  const { data: blankData } = useInfiniteQuery(
    blanksInfiniteQuery({ q: search.q || undefined, category: search.category || undefined, page_size: 8 }),
  );
  const blanks = blankData?.pages.flatMap((p) => p.products) ?? [];

  const products = data?.pages.flatMap((p) => p.products) ?? [];
  const total = data?.pages[0]?.total_results ?? 0;

  const heroCollection = homepage?.hero[0];

  const carouselProducts: ProductListItem[] = useMemo(() => {
    // The admin-curated shelf (blanks + custom published). Without one, fall back to the best-selling pieces.
    const pools = [
      homepage?.featured ?? [],
      heroCollection?.products ?? [],
    ];
    if ((homepage?.featured.length ?? 0) === 0) pools.push(homepage?.trending.products ?? []);
    if (pools.reduce((n, p) => n + p.length, 0) < 3) {
      pools.push(homepage?.new_arrivals.products ?? [], products.slice(0, 8));
    }
    const seen = new Set<string>();
    const combined: ProductListItem[] = [];
    for (const pool of pools) {
      for (const p of pool) {
        if (!seen.has(p.id)) {
          seen.add(p.id);
          combined.push(p);
        }
      }
    }
    return combined.slice(0, 8);
  }, [heroCollection, homepage?.featured, homepage?.trending.products, homepage?.new_arrivals.products, products]);

  const pool = carouselProducts;
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => { warmViewerWhenIdle(); }, []);

  useEffect(() => {
    if (pool.length === 0) return;
    setActiveIndex((i) => ((i % pool.length) + pool.length) % pool.length);
  }, [pool.length]);

  const featured = pool.length > 0 ? pool[activeIndex] : undefined;
  const isBlankFeatured = featured?.kind === "blank";
  const hasMultipleSlides = pool.length > 1;

  const scrollerRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);

  const scrollToIndex = useCallback((i: number, smooth = true) => {
    const el = slideRefs.current[i];
    const sc = scrollerRef.current;
    if (!el || !sc) return;
    sc.scrollTo({ left: el.offsetLeft - (sc.clientWidth - el.clientWidth) / 2, behavior: smooth ? "smooth" : "auto" });
  }, []);

  const onScrollerScroll = useCallback(() => {
    const sc = scrollerRef.current;
    if (!sc) return;
    const mid = sc.scrollLeft + sc.clientWidth / 2;
    let best = 0;
    let bestD = Infinity;
    slideRefs.current.forEach((el, i) => {
      if (!el) return;
      const d = Math.abs(el.offsetLeft + el.clientWidth / 2 - mid);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    setActiveIndex((cur) => {
      if (cur !== best) haptics.selectionChanged?.();
      return best;
    });
  }, []);

  const goToNextSlide = useCallback(() => scrollToIndex(Math.min(activeIndex + 1, pool.length - 1)), [activeIndex, pool.length, scrollToIndex]);
  const goToPrevSlide = useCallback(() => scrollToIndex(Math.max(activeIndex - 1, 0)), [activeIndex, scrollToIndex]);

  const [selectedBlankId, setSelectedBlankId] = useState<string | null>(null);

  // Legacy /marketplace?store=<id> links land on the storefront page.
  if (search.store) return <Navigate to="/store/$storeId" params={{ storeId: search.store }} replace />;

  const gutter = "mx-auto max-w-[1200px] px-5 md:px-10";
  const grid = "grid grid-cols-2 gap-x-4 gap-y-9 md:grid-cols-4 md:gap-x-6 md:gap-y-12";
  const railScroll = "no-scrollbar -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 md:mx-0 md:gap-6 md:px-0";
  const railItem = "w-[44vw] min-w-[160px] max-w-[240px] shrink-0 snap-start md:w-[240px]";
  const catRail = [{ slug: "", name: "All" }, ...(categories ?? [])];
  const sorts: { value: NonNullable<ProductListParams["sort"]>; label: string }[] = [
    { value: "popular", label: "Popular" },
    { value: "newest", label: "Newest" },
    { value: "price_low", label: "Price ↑" },
    { value: "price_high", label: "Price ↓" },
    { value: "rating", label: "Top rated" },
  ];
  const stageAmbient = featured ? ambientOf(featured) : null;
  const stageBg = { background: stageBackground(stageAmbient) };
  // Foreground over the hero follows the product's own scene colour (white on dark, ink on light).
  const tone = stageAmbient ? onColor(stageAmbient) : null;
  const heroActive = !isFiltered && !!homepage && !!featured;
  useEffect(() => {
    setHeroTone(heroActive ? tone : null);
    return () => setHeroTone(null);
  }, [heroActive, tone]);
  const fg = tone === "dark" ? "text-white" : tone === "light" ? "text-neutral-900" : "text-foreground";
  const wash = tone === "dark" ? "bg-white/15" : tone === "light" ? "bg-black/[0.06]" : "bg-foreground/[0.06]";
  const pillOn = "bg-foreground text-background";
  const pillOff = "bg-muted text-muted-foreground hover:text-foreground";
  const pillBase =
    "inline-flex h-11 shrink-0 items-center rounded-full px-5 text-sm transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15";

  const selectedBlank = blanks.find((b) => b.id === selectedBlankId) ?? blanks[0];

  const sectionHead = (eyebrow: string, title: string, href?: string) => (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="silk-eyebrow">{eyebrow}</p>
        <h2 className="mt-2 text-2xl font-medium tracking-tight md:text-3xl">{title}</h2>
      </div>
      {href && (
        <a href={href} className="inline-flex h-11 shrink-0 items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
          See all <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
        </a>
      )}
    </div>
  );

  const makeYourOwn =
    blanks.length > 0 ? (
      <>
        <section id="make-your-own" className={`${gutter} scroll-mt-24`}>
          <div className="relative overflow-hidden rounded-[36px] bg-foreground px-6 py-9 text-background md:px-12 md:py-14">
            <div className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-primary/25 blur-3xl" aria-hidden />
            <div className="relative grid gap-6 md:grid-cols-2 md:items-center md:gap-10">
              <div className="min-w-0 max-w-md">
                <p className="inline-flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-background/60">
                  <Palette className="h-4 w-4" strokeWidth={1.5} /> Blank products
                </p>
                <h2 className="mt-3 text-3xl font-medium tracking-tight md:text-5xl">Make your own</h2>
                <p className="mt-3 text-sm font-normal text-background/65">Pick a blank, open the studio and design something only you will wear. We take it from there: production and delivery.</p>
              </div>
              {selectedBlank && (
                <div className="min-w-0">
                  <div
                    className="relative overflow-hidden rounded-[28px] bg-muted"
                    style={{ background: stageBackground(selectedBlank.background_color) }}
                  >
                    {/* The blank photo sits on the blank's own scene colour (`background_color`). */}
                    <div key={selectedBlank.id} className="animate-silk-rise relative aspect-[4/3] w-full">
                      <img
                        src={fitImage(selectedBlank.mockup_url || selectedBlank.thumbnail_url, 900)}
                        alt={selectedBlank.title}
                        className="absolute inset-0 h-full w-full object-contain"
                        draggable={false}
                      />
                    </div>
                  </div>
                  <div className="mt-4 flex items-end justify-between gap-4">
                    <div className="min-w-0">
                      <p className="truncate text-lg font-medium tracking-tight">{selectedBlank.title}</p>
                      {selectedBlank.retail_price ? (
                        <p className="tabular mt-0.5 text-sm text-background/65">from {formatPrice(selectedBlank.retail_price, selectedBlank.currency)}</p>
                      ) : null}
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {selectedBlank.blank_colors?.slice(0, 6).map((c) => (
                          <ColorDot key={c.name + c.hex} hex={c.hex} size={16} title={c.name} />
                        ))}
                        {selectedBlank.blank_sizes && selectedBlank.blank_sizes.length > 0 && (
                          <span className="text-[11px] text-background/55">{[...new Set(selectedBlank.blank_sizes.map(shortSize))].join(" · ")}</span>
                        )}
                      </div>
                    </div>
                    <Link
                      to="/studio"
                      search={{ blank: selectedBlank.slug }}
                      aria-label={`Open the studio with ${selectedBlank.title}`}
                      onClick={() => haptics.impactOccurred("light")}
                      className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-background text-foreground transition-all duration-300 ease-[var(--ease-silk)] hover:scale-105 active:scale-95 md:h-20 md:w-20"
                    >
                      <ArrowRight className="h-6 w-6" strokeWidth={1.5} />
                    </Link>
                  </div>
                  {blanks.length > 1 && (
                    <div className="no-scrollbar -mx-1 mt-4 flex gap-2 overflow-x-auto px-1 py-1" role="listbox" aria-label="Choose a blank">
                      {blanks.map((b) => {
                        const on = b.id === selectedBlank.id;
                        return (
                          <button
                            key={b.id}
                            type="button"
                            role="option"
                            aria-selected={on}
                            aria-label={b.title}
                            onClick={() => {
                              haptics.impactOccurred("light");
                              setSelectedBlankId(b.id);
                            }}
                            className={`grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-muted transition-all duration-300 ease-[var(--ease-silk)] active:scale-95 ${on ? "ring-2 ring-background" : "opacity-70"}`}
                          >
                            <img src={b.thumbnail_url || b.mockup_url || ""} alt="" className="h-full w-full object-cover" draggable={false} />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
        <section className={gutter} aria-label="Blank products">
          <div className={railScroll}>
            {blanks.map((p) => (
              <div key={p.id} className={railItem}>
                <ProductCard product={p} />
              </div>
            ))}
          </div>
        </section>
      </>
    ) : null;

  const productRail = (eyebrow: string, title: string, items: ProductListItem[]) =>
    items.length > 0 ? (
      <section className={gutter}>
        {sectionHead(eyebrow, title, "#explor")}
        <div className={railScroll}>
          {items.slice(0, 10).map((p, i) => (
            <div key={p.id} className={`${railItem} animate-silk-rise`} style={{ animationDelay: `${Math.min(i, 5) * 60}ms` }}>
              <ProductCard product={p} size="compact"/>
            </div>
          ))}
        </div>
      </section>
    ) : null;

  return (
    <div className="pb-10 md:pb-28">
      {/* STAGE: swipe carousel of featured pieces, header floats over it */}
      {!isFiltered && homepage && featured && (
        <section className={`relative -mt-[var(--tg-safe-area-top,0px)] flex min-h-[100dvh] flex-col overflow-hidden md:mt-0 ${fg}`} style={stageBg}>
          <AnimatePresence initial={false}>
            <motion.div
              key={stageAmbient ?? "neutral"}
              className="pointer-events-none absolute inset-0 z-0"
              style={{ background: stageBackground(stageAmbient) }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5 }}
              aria-hidden
            />
          </AnimatePresence>
          <div className={`${gutter} relative z-10 flex flex-1 flex-col justify-center pb-8 pt-[calc(var(--tg-safe-area-top,0px)+4.25rem)] md:pb-16 md:pt-28`}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:items-center md:gap-14">
              <div className="relative select-none">
                <div className="relative z-10">
                  <div
                    ref={scrollerRef}
                    onScroll={onScrollerScroll}
                    className="no-scrollbar -mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto overflow-y-hidden px-[11%] pb-26 pt-2 -mb-6 -mt-0 md:mx-0 md:px-[11%] md:pb-24 md:pt-8"
                    style={{ touchAction: "pan-x pan-y" }}
                  >
                    {pool.map((p, i) => {
                      const on = i === activeIndex;
                      const stock = getStockBadge(p);
                      return (
                        <div
                          key={p.id}
                          ref={(el) => {
                            slideRefs.current[i] = el;
                          }}
                          className="w-[86%] max-w-[460px] shrink-0 snap-center md:w-[86%]"
                        >
                          <button
                            type="button"
                            aria-label={p.kind === "blank" ? `Customize ${p.title}` : `Open ${p.title}`}
                            onClick={() => {
                              if (!on) return scrollToIndex(i);
                              haptics.impactOccurred("light");
                              if (p.kind === "blank") navigate({ to: "/studio", search: { blank: p.slug } });
                              else navigate({ to: "/product/$slug", params: { slug: p.slug } });
                            }}
                            className={`relative block h-[clamp(220px,calc(100dvh_-_29rem_-_var(--tg-safe-area-top,0px)),620px)] w-full md:h-[min(62dvh,620px)] transition-all duration-500 ease-[var(--ease-silk)] ${on ? "scale-[1.15] opacity-100" : "scale-90 opacity-60"}`}
                          >
                            <div className="absolute inset-x-[18%] bottom-[6%] h-6 rounded-[50%] bg-foreground/20 blur-xl" aria-hidden />
                            {(p.mockup_url || p.thumbnail_url) ? <img
                              src={fitImage(p.mockup_url || p.thumbnail_url, 900)}
                              alt={p.title}
                              className={`relative h-full w-full object-contain transition-transform duration-500 ease-[var(--ease-silk)] drop-shadow-[0_24px_28px_rgba(0,0,0,0.16)] origin-[50%_62%] ${on ? "scale-[1.4]" : "scale-100"}`}
                              draggable={false}
                              loading={i === 0 ? "eager" : "lazy"}
                            /> : (
                              <span className="relative grid h-full w-full place-items-center opacity-60"><Palette className="h-16 w-16" strokeWidth={1} /></span>
                            )}
                            {on && (
                              <span className="absolute left-0 top-0 z-20 flex flex-col items-start gap-1.5">
                                {p.is_limited_edition && <LimitedBadge editionSize={p.edition_size} />}
                                {stock && (
                                  <Tip label={stock.kind === "out" ? "Currently out of stock" : stock.kind === "limited" ? "Few left in stock" : stock.label}>
                                    <span className="w-fit rounded-full bg-background/70 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] text-foreground backdrop-blur-md">
                                      {stock.label}
                                    </span>
                                  </Tip>
                                )}
                              </span>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  {hasMultipleSlides && (
                    <>
                      <span className="absolute left-0 top-1/2 hidden -translate-y-1/2 md:inline-flex">
                      <button
                        type="button"
                        aria-label="Previous piece"
                        onClick={goToPrevSlide}
                        disabled={activeIndex === 0}
                        className={`grid h-11 w-11 place-items-center rounded-full ${wash} backdrop-blur-md transition-all active:scale-95 disabled:opacity-30`}
                      >
                        <ChevronLeft className="h-5 w-5" strokeWidth={1.5} />
                      </button>
                      </span>
                      <span className="absolute right-0 top-1/2 hidden -translate-y-1/2 md:inline-flex">
                      <button
                        type="button"
                        aria-label="Next piece"
                        onClick={goToNextSlide}
                        disabled={activeIndex >= pool.length - 1}
                        className={`grid h-11 w-11 place-items-center rounded-full ${wash} backdrop-blur-md transition-all active:scale-95 disabled:opacity-30`}
                      >
                        <ChevronRight className="h-5 w-5" strokeWidth={1.5} />
                      </button>
                      </span>
                      {/* Small screens: a gentle nudge on the first and last slide only, so it's clear the stage swipes. */}
                      {activeIndex === 0 && (
                        <motion.button
                          type="button"
                          aria-label="Next piece"
                          onClick={goToNextSlide}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1, x: [0, 5, 0] }}
                          transition={{ opacity: { duration: 0.3 }, x: { duration: 1.4, repeat: Infinity, ease: "easeInOut" } }}
                          className={`absolute -right-2 top-1/2 z-20 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full ${wash} backdrop-blur-md active:scale-95 md:hidden`}
                        >
                          <ChevronRight className="h-5 w-5" strokeWidth={1.5} />
                        </motion.button>
                      )}
                      {activeIndex === pool.length - 1 && (
                        <motion.button
                          type="button"
                          aria-label="Previous piece"
                          onClick={goToPrevSlide}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1, x: [0, -5, 0] }}
                          transition={{ opacity: { duration: 0.3 }, x: { duration: 1.4, repeat: Infinity, ease: "easeInOut" } }}
                          className={`absolute -left-2 top-1/2 z-20 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full ${wash} backdrop-blur-md active:scale-95 md:hidden`}
                        >
                          <ChevronLeft className="h-5 w-5" strokeWidth={1.5} />
                        </motion.button>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div key={featured.id} className="relative z-30 min-w-0 animate-silk-rise">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <h1 className="truncate text-2xl font-medium leading-tight tracking-tight">
                      {featured.title}
                    </h1>
                    <p className="mt-1.5 truncate text-sm font-normal opacity-70">
                      {isBlankFeatured ? (featured.store.slug ? featured.store.name : "Blank · make it yours") : `By ${featured.store.name}`}
                      {featured.rating > 0 && (
                        <Tip label={`Average rating ${featured.rating.toFixed(1)} out of 5`} className="ml-1">
                          <span className="tabular">
                            · <Heart className="inline h-3 w-3 fill-gold text-gold" strokeWidth={1.5} /> {featured.rating.toFixed(1)}
                          </span>
                        </Tip>
                      )}
                    </p>
                  </div>
                  {featured.retail_price ? (
                    <p className="tabular shrink-0 text-xl font-semibold tracking-tight md:text-2xl">
                      {isBlankFeatured && <span className="mr-1 text-xs font-normal opacity-70 md:text-sm">From</span>}
                      {formatPrice(featured.retail_price, featured.currency, false, { hideDecimals: true })}
                    </p>
                  ) : null}
                </div>

                <FeaturedVariants product={featured} wash={wash} />

                {(featured.blank_specs?.length ?? 0) > 0 ? (
                  <BlankSpecs specs={featured.blank_specs!} wash={wash} />
                ) : (
                <CategoryMarquee
                  categories={categories ?? []}
                  wash={wash}
                  onPick={(slug) => {
                    haptics.impactOccurred("light");
                    navigate({ to: "/marketplace", search: { ...search, category: slug }, hash: "explor" });
                  }}
                />
                )}

                  {hasMultipleSlides ? (
                    <div className="mt-4 flex justify-center gap-1.5">
                      {pool.map((p, i) => (
                        <button
                          key={p.id}
                          type="button"
                          aria-label={`Show piece ${i + 1}`}
                          onClick={() => scrollToIndex(i)}
                          className="grid h-6 place-items-center"
                        >
                          <span className={`block h-1 rounded-full transition-all duration-300 ease-[var(--ease-silk)] ${i === activeIndex ? "w-5 bg-current" : "w-1.5 bg-current opacity-30"}`} />
                        </button>
                      ))}
                    </div>
                  ) : null}
                {(() => {
                  const ctaClass = `mt-4 flex h-14 w-full items-center justify-between rounded-full pl-7 pr-2 text-sm font-medium ${tone === "dark" ? "bg-white text-neutral-900" : tone === "light" ? "bg-neutral-900 text-white" : "bg-foreground text-background"} transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/30`;
                  const arrow = (
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-current/15">
                      <ArrowRight className="h-[18px] w-[18px]" strokeWidth={1.5} />
                    </span>
                  );
                  // A blank opens the studio with that blank; a published piece opens its page.
                  return isBlankFeatured ? (
                    <Link to="/studio" search={{ blank: featured.slug }} onClick={() => haptics.impactOccurred("light")} className={ctaClass}>
                      Customize &amp; Order
                      {arrow}
                    </Link>
                  ) : (
                    <Link to="/product/$slug" params={{ slug: featured.slug }} onClick={() => haptics.impactOccurred("light")} className={ctaClass}>
                      Order this design
                      {arrow}
                    </Link>
                  );
                })()}

                <div className="mt-4 flex items-center justify-between gap-3">
                  <div className="flex gap-1 text-sm">
                    <a href="#explor" className="inline-flex h-11 items-center rounded-full px-3 opacity-70 transition-opacity hover:opacity-100">Collections <ArrowRight className="h-3 w-3" /></a>
                    <a href="#make-your-own" className="inline-flex h-11 items-center rounded-full px-3 opacity-70 transition-opacity hover:opacity-100">Make your own <ArrowRight className="h-3 w-3" /></a>
                  </div>
                  <button type="button" aria-label="Search" onClick={() => openSearch(true)} className={`grid h-11 w-11 place-items-center rounded-full ${wash} backdrop-blur-md transition-all active:scale-95`}>
                    <Search className="h-[18px] w-[18px]" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {!isFiltered && isHomepageLoading && (
        <section className="relative -mt-[var(--tg-safe-area-top,0px)] flex min-h-[100dvh] flex-col overflow-hidden bg-muted/40 md:mt-0" aria-busy="true" aria-label="Loading featured pieces">
          <div className={`${gutter} relative z-10 flex flex-1 flex-col justify-center pb-8 pt-[calc(var(--tg-safe-area-top,0px)+4.25rem)] md:pb-16 md:pt-28`}>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:items-center md:gap-14">
              {/* Slides: the centred piece with the next one peeking in, like the real stage */}
              <div className="no-scrollbar -mx-5 flex gap-3 overflow-hidden px-[11%] pb-6 pt-2 md:mx-0 md:pt-8">
                <div className="aspect-[4/5] w-[86%] max-w-[460px] shrink-0 animate-pulse rounded-[36px] bg-muted" />
                <div className="aspect-[4/5] w-[86%] max-w-[460px] shrink-0 animate-pulse rounded-[36px] bg-muted/60" />
              </div>
              <div className="min-w-0">
                {/* Title + price */}
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="h-7 w-3/4 animate-pulse rounded-full bg-muted" />
                    <div className="h-3.5 w-1/3 animate-pulse rounded-full bg-muted" />
                  </div>
                  <div className="h-7 w-20 animate-pulse rounded-full bg-muted" />
                </div>
                {/* Variant pills: 3D view, colours, sizes, sold */}
                <div className="mt-4 flex flex-wrap gap-2">
                  {[88, 72, 96, 64].map((w, i) => <div key={i} className="h-9 animate-pulse rounded-full bg-muted" style={{ width: w }} />)}
                </div>
                {/* Category pills */}
                <div className="mt-4 flex gap-2 overflow-hidden">
                  {[76, 92, 68, 84, 72].map((w, i) => <div key={i} className="h-9 shrink-0 animate-pulse rounded-full bg-muted" style={{ width: w }} />)}
                </div>
                {/* Slide dots */}
                <div className="mt-4 flex justify-center gap-1.5">
                  <div className="h-1 w-5 animate-pulse rounded-full bg-muted" />
                  {[0, 1, 2].map((i) => <div key={i} className="h-1 w-1.5 animate-pulse rounded-full bg-muted" />)}
                </div>
                {/* CTA */}
                <div className="mt-4 h-14 w-full animate-pulse rounded-full bg-muted" />
              </div>
            </div>
          </div>
        </section>
      )}

      <div className={`space-y-14 md:space-y-20 ${isFiltered ? "pt-[calc(var(--tg-safe-area-top,0px)+5.25rem)] md:pt-28" : "pt-10 md:pt-16"}`}>
        {makeYourOwn}

        {!isFiltered && homepage && productRail(
            homepage.trending.title || "Trending",
            "In rotation now",
            homepage.featured.length > 0 ? homepage.featured : homepage.trending.products
        )}
        {!isFiltered && homepage && productRail(
            "New from creators",
            "Collections",
            homepage.new_arrivals.products
        )}
        
        {/* TOP CREATORS */}
        {!isFiltered && homepage && homepage.top_stores.length > 0 && (
          <section className={gutter}>
            {sectionHead("Storefronts", "Top creators")}
            <div className={`${railScroll} gap-5 md:gap-8`}>
              {homepage.top_stores.map((s) => (
                <button
                  key={s.slug}
                  onClick={() => {
                    haptics.impactOccurred("light");
                    navigate({ to: "/store/$storeId", params: { storeId: s.slug } });
                  }}
                  className="group flex w-20 shrink-0 snap-start flex-col items-center gap-2 text-center active:scale-[0.98] md:w-24"
                >
                  <span className="silk-display grid h-20 w-20 place-items-center overflow-hidden rounded-full bg-muted text-2xl text-primary-ink transition-all duration-300 ease-[var(--ease-silk)] group-hover:bg-primary/10 md:h-24 md:w-24">
                    {s.logo_url ? <img src={s.logo_url} alt="" className="h-full w-full object-cover" loading="lazy" /> : s.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="w-full truncate text-xs font-medium tracking-tight">{s.name}</span>
                  <span className="tabular -mt-1.5 text-[11px] text-muted-foreground">{s.product_count} pieces</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* EXPLOR ALL */}
        <section id="explor" className={`${gutter} scroll-mt-24`}>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="silk-eyebrow">{isFiltered ? "Collections" : "Ready-made"}</p>
              <h2 className="mt-2 text-2xl font-medium tracking-tight md:text-3xl">{search.q ? `“${search.q}”` : search.blank ? "Made on this blank" : isFiltered ? "Results" : "Collections"}</h2>
              {total > 0 && <p className="tabular mt-1.5 text-xs text-muted-foreground">{total} products</p>}
            </div>
            {isFiltered && (
              <Link
                to="/marketplace"
                onClick={() => haptics.impactOccurred("light")}
                className="inline-flex h-11 items-center rounded-full bg-muted px-5 text-sm font-medium text-muted-foreground transition-all duration-300 ease-[var(--ease-silk)] hover:text-foreground active:scale-[0.98]"
              >
                Clear filters
              </Link>
            )}
          </div>

          <div className="mb-8 space-y-3">
            {catRail.length > 1 && (
              <nav aria-label="Categories">
                <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0" role="tablist">
                  {catRail.map((c) => {
                    const active = (search.category ?? "") === c.slug;
                    return (
                      <button
                        key={c.slug || "all"}
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          haptics.impactOccurred("light");
                          navigate({ to: "/marketplace", search: { ...search, category: c.slug || undefined }, hash: "explor" });
                        }}
                        className={`${pillBase} ${active ? pillOn : pillOff}`}
                      >
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              </nav>
            )}
            <div className="no-scrollbar -mx-5 flex items-center gap-2 overflow-x-auto px-5 md:mx-0 md:px-0" role="group" aria-label="Sort">
              <span className="silk-eyebrow mr-1 shrink-0">Sort</span>
              {sorts.map((o) => {
                const active = (search.sort || "popular") === o.value;
                return (
                  <button
                    key={o.value}
                    aria-pressed={active}
                    onClick={() => {
                      haptics.impactOccurred("light");
                      navigate({ to: "/marketplace", search: { ...search, sort: o.value === "popular" ? undefined : o.value }, hash: "explor" });
                    }}
                    className={`${pillBase} h-9 px-4 text-xs ${active ? pillOn : pillOff}`}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
          </div>

          {isLoading ? (
            <div className={grid}>
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i}>
                  <div className="aspect-[4/5] animate-pulse rounded-3xl bg-muted" />
                  <div className="mt-3 h-3 w-2/3 animate-pulse rounded-full bg-muted" />
                  <div className="mt-2 h-3 w-1/3 animate-pulse rounded-full bg-muted" />
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            search.q ? (
              <SearchSuggestions
                query={search.q}
                onSearch={(t) => navigate({ to: "/marketplace", search: { ...search, q: t }, hash: "explor" })}
              />
            ) : (
              <div className="flex flex-col items-center py-20 text-center">
                <h3 className="silk-display text-3xl">No pieces found</h3>
                <p className="mt-2 text-sm text-muted-foreground">Try a different category or clear your filters.</p>
                <Link to="/marketplace" className="mt-6 inline-flex h-11 items-center rounded-full bg-muted px-6 text-sm font-medium transition-all duration-300 ease-[var(--ease-silk)] hover:bg-primary/10 active:scale-[0.98]">
                  Clear filters
                </Link>
              </div>
            )
          ) : (
            <>
              <div className={grid}>
                {products.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>

              {hasNextPage && (
                <div className="mt-14 flex justify-center">
                  <button
                    onClick={() => {
                      haptics.impactOccurred("light");
                      fetchNextPage();
                    }}
                    disabled={isFetchingNextPage}
                    className="inline-flex h-12 items-center gap-2 rounded-full bg-muted px-7 text-sm font-medium transition-all duration-300 ease-[var(--ease-silk)] hover:bg-primary/10 active:scale-[0.98] disabled:opacity-50"
                  >
                    {isFetchingNextPage && <Loader2 className="h-[18px] w-[18px] animate-spin" strokeWidth={1.5} />}
                    {isFetchingNextPage ? "Loading…" : "Load more pieces"}
                  </button>
                </div>
              )}
            </>
          )}
        </section>

      </div>
    </div>
  );
}


/** Row of pills for the featured piece: colours (stacked dots), sizes (mini chips) and sold count. All from the list row — no extra request. */
function FeaturedVariants({ product, wash }: { product: ProductListItem; wash: string }) {
  const colors = (product.available_colors ?? product.blank_colors?.map((c) => ({ id: c.name, ...c })) ?? []).filter((c) => !!c.hex);
  const sizes = [...new Set((product.available_sizes?.map((s) => s.label) ?? product.blank_sizes ?? []).map(shortSize))];
  // BACKEND ASSUMPTION: `like_count` on list rows (see BACKEND_NOTES).
  const likes = (product as ProductListItem & { like_count?: number }).like_count;
  const sold = product.sold_quantity;
  const pill = `inline-flex h-9 items-center gap-2 rounded-full px-3 text-[12px] ${wash}`;
  // Customize-first: point at what creators already made on this blank (thumbnail stack for blanks).
  const blankId = product.kind === "blank" ? product.id : product.blank_id;
  const explore = product.kind === "blank" ? (
    <CreatorDesignsStack blankId={product.id} title={product.title} pill={pill} />
  ) : (
    product.store.slug ? (
      <Tip label={`More from ${product.store.name}`}>
        <Link to="/store/$storeId" params={{ storeId: product.store.slug }} className={`${pill} transition-opacity hover:opacity-70 active:scale-[0.98]`}>
          <Store className="h-3.5 w-3.5" strokeWidth={1.5} /> Visit store
        </Link>
      </Tip>
    ) : null
  );
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2" aria-label="Available options">
      {colors.length > 0 && (
        <Tip label={`Available colours: ${colors.map((c) => c.name).join(", ")}`}>
          <span className={pill} aria-label={`${colors.length} colours`}>
            <span className="flex -space-x-1.5">
              {colors.slice(0, 3).map((c) => (
                <ColorDot key={c.id} hex={c.hex} size={18} />
              ))}
            </span>
            {colors.length > 3 && <span className="tabular text-[11px] opacity-70">+{colors.length - 3}</span>}
          </span>
        </Tip>
      )}
      {sizes.length > 0 && (
        <Tip label={`Sizes: ${sizes.join(", ")}`}>
          <span className={pill} aria-label={`${sizes.length} sizes`}>
            <span className="flex -space-x-1">
              {sizes.slice(0, 3).map((z) => (
                <span key={z} className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-background px-1 text-[9px] font-medium leading-none text-foreground">
                  {z}
                </span>
              ))}
            </span>
            {sizes.length > 3 && <span className="tabular text-[11px] opacity-70">+{sizes.length - 3}</span>}
          </span>
        </Tip>
      )}
      {explore}
      {likes ? (
        <Tip label={`${likes} people like this`}>
          <span className={`${pill} tabular`}><Heart className="h-3.5 w-3.5" strokeWidth={1.5} /> {likes}</span>
        </Tip>
      ) : sold > 0 ? (
        <Tip label={`${sold} sold so far`}>
          <span className={`${pill} tabular`}>{sold} sold</span>
        </Tip>
      ) : null}
    </div>
  );
}

/** Continuous marquee of category pills (duplicate-track loop). Pauses on hover/touch; static scroller under reduced motion. */
function CategoryMarquee({
  categories,
  wash,
  onPick,
}: {
  categories: { slug: string; name: string }[];
  wash: string;
  onPick: (slug: string) => void;
}) {
  const [paused, setPaused] = useState(false);
  const resume = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (resume.current) clearTimeout(resume.current); }, []);
  if (categories.length === 0) return null;
  const pillCls = `inline-flex h-9 shrink-0 items-center rounded-full px-4 text-[13px] transition-opacity hover:opacity-70 active:scale-[0.98] ${wash}`;
  const renderSet = (dup: boolean) =>
    categories.map((c) => (
      <button
        key={(dup ? "d-" : "") + c.slug}
        type="button"
        tabIndex={dup ? -1 : 0}
        aria-hidden={dup || undefined}
        onClick={() => onPick(c.slug)}
        className={pillCls}
      >
        {c.name}
      </button>
    ));
  const duration = Math.max(20, categories.length * 4);
  return (
    <nav aria-label="Browse categories" className="relative -mx-5 mt-3 overflow-hidden px-0 md:mx-0 motion-reduce:overflow-x-auto motion-reduce:no-scrollbar">
      <style>{`@keyframes m-marquee{from{transform:translateX(0)}to{transform:translateX(-50%)}}@media (prefers-reduced-motion:reduce){.m-marquee{animation:none!important}}`}</style>
      <div
        className="m-marquee flex w-max gap-2 ml-5 pr-2 md:ml-0"
        style={{ animation: `m-marquee ${duration}s linear infinite`, animationPlayState: paused ? "paused" : "running" }}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={() => {
          if (resume.current) clearTimeout(resume.current);
          setPaused(true);
        }}
        onTouchEnd={() => {
          resume.current = setTimeout(() => setPaused(false), 1800);
        }}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        {renderSet(false)}
        {renderSet(true)}
      </div>
    </nav>
  );
}


/**
 * Material / fit / print details of the featured product on ONE line (where the category pills were):
 * the first detail as a pill, a "+N" counter, and the full list in a card that opens upward on tap.
 */
function BlankSpecs({ specs, wash }: { specs: { label: string; value: string }[]; wash: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const [first, ...rest] = specs;
  if (!first) return null;
  return (
    <div ref={box} className="relative mt-4">
      <Tip label="Tap for all details">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => { haptics.impactOccurred("light"); setOpen((o) => !o); }}
          className={`flex h-9 max-w-full items-center gap-2 overflow-hidden rounded-full px-3.5 text-[12px] transition-opacity hover:opacity-80 active:scale-[0.98] ${wash}`}
        >
          <span className="shrink-0 opacity-60">{first.label}</span>
          <span className="min-w-0 truncate font-medium">{first.value}</span>
          {rest.length > 0 && <span className="tabular shrink-0 rounded-full bg-background/70 px-1.5 text-[11px] text-foreground">+{rest.length}</span>}
          <ChevronDown className={`h-3.5 w-3.5 shrink-0 opacity-60 transition-transform ${open ? "rotate-180" : ""}`} strokeWidth={1.5} />
        </button>
      </Tip>
      {open && (
        <dl role="dialog" aria-label="Product details" className="absolute bottom-full left-0 z-40 mb-2 w-[min(20rem,calc(100vw-2.5rem))] space-y-2.5 rounded-3xl border border-border bg-background p-4 text-foreground shadow-glass">
          {specs.map((x) => (
            <div key={x.label} className="flex gap-4 text-[13px]">
              <dt className="w-24 shrink-0 text-muted-foreground">{x.label}</dt>
              <dd className="min-w-0 break-words font-medium">{x.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

/**
 * Shows buyers that creators have already designed on this blank: a stack of thumbnails that opens a small
 * rounded card right here (2-column grid with prices) and a button to explore them all in the collection.
 * Hidden until there is at least one design.
 */
function CreatorDesignsStack({ blankId, title, pill }: { blankId: string; title: string; pill: string }) {
  const { data } = useInfiniteQuery(productsInfiniteQuery({ blank: blankId, page_size: 6 }));
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  // Horizontal nudge so the card never leaves the screen: when it would overflow, it centres in the viewport.
  const [shift, setShift] = useState(0);
  useLayoutEffect(() => {
    if (!open || !box.current || !card.current) return;
    const place = () => {
      const r = box.current!.getBoundingClientRect();
      const w = card.current!.offsetWidth;
      const vw = document.documentElement.clientWidth;
      const margin = 12;
      setShift(r.left + w > vw - margin || r.left < margin ? Math.round((vw - w) / 2 - r.left) : 0);
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const page = data?.pages[0];
  const designs = (page?.products ?? []).filter((p) => p.kind !== "blank");
  if (designs.length === 0) return null;
  const total = Math.max(page?.total_results ?? designs.length, designs.length);
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => { haptics.impactOccurred("light"); setOpen((o) => !o); }}
        className={`${pill} gap-2.5 pl-1.5 transition-opacity hover:opacity-80 active:scale-[0.98]`}
      >
        <span className="flex -space-x-2.5">
          {designs.slice(0, 3).map((d) => (
            <img key={d.id} src={sizedImage(d.thumbnail_url || d.mockup_url, 72)} alt="" loading="lazy" draggable={false} className="h-7 w-7 rounded-full bg-background object-cover ring-2 ring-background/80" style={d.background_color ? { background: d.background_color } : undefined} />
          ))}
        </span>
        <span>Designs</span>
      </button>
      {open && (
        <div
          ref={card}
          role="dialog"
          aria-label={`Creator designs on ${title}`}
          style={{ transform: `translateX(${shift}px)` }}
          className="absolute bottom-full left-0 z-40 mb-2 flex w-[min(20rem,calc(100vw-2.5rem))] flex-col rounded-3xl border border-border bg-background p-4 text-foreground shadow-glass"
        >
          <p className="shrink-0 text-sm font-medium tracking-tight">Already designed on this {title}</p>
          <p className="mt-1 shrink-0 text-xs leading-relaxed text-muted-foreground">Order one of these as it is, or start from the blank and design your own.</p>
          <div className="no-scrollbar -mx-1 mt-3 flex snap-x snap-mandatory gap-2.5 overflow-x-auto overscroll-x-contain px-1">
            {designs.map((d) => (
              <Link key={d.id} to="/product/$slug" params={{ slug: d.slug }} onClick={() => haptics.impactOccurred("light")} className="block w-[7.25rem] shrink-0 snap-start active:scale-[0.98]">
                <span className="block aspect-square overflow-hidden rounded-2xl bg-muted" style={d.background_color ? { background: d.background_color } : undefined}>
                  <img src={sizedImage(d.thumbnail_url || d.mockup_url, 240)} alt={d.title} loading="lazy" draggable={false} className="h-full w-full object-contain" />
                </span>
                <span className="mt-1.5 block truncate text-[12px] font-medium">{d.title}</span>
                <span className="tabular block text-[11px] text-muted-foreground">{formatPrice(d.retail_price, d.currency)}</span>
              </Link>
            ))}
          </div>
          <Link
            to="/marketplace"
            search={{ blank: blankId }}
            hash="explor"
            onClick={() => { haptics.impactOccurred("light"); setOpen(false); }}
            className="mt-3.5 flex h-11 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-foreground text-sm font-medium text-background active:scale-[0.98]"
          >
            Explore all {total} <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
          </Link>
        </div>
      )}
    </div>
  );
}
