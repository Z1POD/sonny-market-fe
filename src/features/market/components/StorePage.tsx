// src/features/market/components/StorePage.tsx
//
// A creator's storefront (/store/$storeId): full-bleed banner starting at the very top, logo, name, and the
// creator's published pieces. Reachable by link (/store/<id>, /s/<id>) and Telegram deep link (start_param "s_<id>").

import { useInfiniteQuery } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { ChevronLeft, Loader2, Search, Store as StoreIcon } from "lucide-react";
import { isTelegramMiniApp } from "@/shared/hooks/use-telegram";
import { haptics } from "@/shared/lib/haptics";
import { productsInfiniteQuery } from "../queries";
import { ProductCard } from "./ProductCard";

export const storeProductsParams = (storeId: string) => ({ store: storeId, sort: "popular" as const, page_size: 12 });

export function StorePage({ storeId }: { storeId: string }) {
  const router = useRouter();
  const inTelegram = isTelegramMiniApp();
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } = useInfiniteQuery(
    productsInfiniteQuery(storeProductsParams(storeId)),
  );
  const products = data?.pages.flatMap((p) => p.products) ?? [];
  const total = data?.pages[0]?.total_results ?? products.length;
  const store = products[0]?.store;

  const back = () => {
    if (router.history.canGoBack()) router.history.back();
    else void router.navigate({ to: "/marketplace" });
  };

  return (
    <div className="pb-24 md:pb-10">
      {/* Banner: edge to edge from the top of the screen (behind the floating header on desktop). */}
      <section className="relative md:-mt-[5.5rem]">
        <div className="relative h-52 w-full overflow-hidden bg-gradient-to-br from-emerald/30 via-emerald to-primary/60 md:h-80">
          {store?.banner_url && <img src={store.banner_url} alt="" className="h-full w-full object-cover" />}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-background to-transparent" />
        </div>

        {!inTelegram && (
          <button
            onClick={back}
            aria-label="Back"
            className="absolute left-4 top-[calc(env(safe-area-inset-top)+0.75rem)] grid h-10 w-10 place-items-center rounded-full border border-border/60 bg-background/70 text-foreground shadow-sm backdrop-blur md:hidden"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}

        <div className="relative z-10 mx-auto -mt-12 flex max-w-7xl items-end gap-4 px-4 md:-mt-14 md:px-8">
          <div className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-full border-4 border-background bg-muted text-3xl font-semibold text-primary-ink shadow-elevated md:h-28 md:w-28">
            {store?.logo_url ? <img src={store.logo_url} alt="" className="h-full w-full object-cover" /> : store ? store.name.slice(0, 1).toUpperCase() : <StoreIcon className="h-8 w-8 text-muted-foreground" />}
          </div>
          <div className="min-w-0 pb-2">
            <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">Creator store</p>
            <h1 className="truncate text-2xl font-semibold tracking-tight md:text-4xl">{store?.name ?? (isLoading ? "…" : "Store")}</h1>
            {total > 0 && <p className="mt-0.5 text-xs text-muted-foreground">{total} {total === 1 ? "piece" : "pieces"}</p>}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-8 md:px-8">
        {isLoading ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => <div key={i} className="aspect-square animate-pulse rounded-2xl bg-muted/40" />)}
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border bg-muted/20 p-12 text-center">
            <Search className="mx-auto mb-3 h-5 w-5 text-muted-foreground" />
            <h3 className="text-base font-semibold">No pieces yet</h3>
            <p className="mt-1 text-sm text-muted-foreground">This creator hasn't published anything that's available right now.</p>
            <Link to="/marketplace" className="mt-4 inline-block text-sm font-medium text-primary-ink">Browse the marketplace</Link>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 md:gap-4">
              {products.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
            {hasNextPage && (
              <div className="mt-8 flex justify-center">
                <button
                  onClick={() => { haptics.impactOccurred("light"); void fetchNextPage(); }}
                  disabled={isFetchingNextPage}
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-surface px-6 text-sm font-medium transition hover:border-primary disabled:opacity-50"
                >
                  {isFetchingNextPage && <Loader2 className="h-4 w-4 animate-spin" />}
                  {isFetchingNextPage ? "Loading…" : "Load more pieces"}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
