// src/features/market/components/StorePage.tsx
//
// A creator's storefront (/store/$storeId): full-bleed banner starting at the very top, logo, name, and the
// creator's published pieces. Reachable by link (/store/<id>, /s/<id>) and Telegram deep link (start_param "s_<id>").

import { safeBack } from "@/shared/lib/navigation";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { Loader2, Store as StoreIcon } from "lucide-react";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { haptics } from "@/shared/lib/haptics";
import { productsInfiniteQuery } from "../queries";
import { ProductCard } from "./ProductCard";

export const storeProductsParams = (storeId: string) => ({ store: storeId, sort: "popular" as const, page_size: 12 });

export function StorePage({ storeId }: { storeId: string }) {
  const router = useRouter();
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } = useInfiniteQuery(
    productsInfiniteQuery(storeProductsParams(storeId)),
  );
  const products = data?.pages.flatMap((p) => p.products) ?? [];
  const total = data?.pages[0]?.total_results ?? products.length;
  const store = products[0]?.store;
  const theme = store?.theme;
  const bannerUrl = theme?.banner_url || store?.banner_url;

  const back = () => {
    safeBack(router, "/marketplace");
  };

  return (
    <div className="pb-24 md:pb-10">
      {/* Banner: edge to edge from the top of the screen (behind the floating header on desktop). */}
      <section className="relative md:-mt-[5.5rem]">
        <div className="relative h-52 w-full overflow-hidden bg-muted md:h-80" style={theme?.background ? { background: theme.background } : undefined}>
          {bannerUrl ? (
            <img src={bannerUrl} alt="" className="h-full w-full object-cover" />
          ) : theme?.background ? null : (
            <div className="h-full w-full bg-gradient-to-br from-primary/10 via-muted to-primary/20" />
          )}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-background to-transparent" />
        </div>

        <PageHeader overlay backFallback="/marketplace" onBack={back} />

        <div className="relative z-10 mx-auto -mt-12 flex max-w-[1200px] items-end gap-5 px-5 md:-mt-14 md:px-10">
          <div className="silk-display grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-full border-4 border-background bg-card text-4xl text-primary-ink md:h-28 md:w-28">
            {store?.logo_url ? <img src={store.logo_url} alt="" className="h-full w-full object-cover" /> : store ? store.name.slice(0, 1).toUpperCase() : <StoreIcon className="h-8 w-8 text-muted-foreground" strokeWidth={1.5} />}
          </div>
          <div className="min-w-0 pb-2 animate-silk-rise">
            <p className="silk-eyebrow" style={theme?.accent ? { color: theme.accent } : undefined}>Creator store</p>
            <h1 className="mt-1 truncate text-3xl font-medium tracking-tight md:text-5xl" style={theme?.text ? { color: theme.text } : undefined}>{store?.name ?? (isLoading ? "…" : "Store")}</h1>
            {total > 0 && <p className="tabular mt-1 text-xs text-muted-foreground">{total} {total === 1 ? "piece" : "pieces"}</p>}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-5 pt-12 md:px-10">
        {isLoading ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-9 md:grid-cols-4 md:gap-x-6 md:gap-y-12">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i}>
                <div className="aspect-[4/5] animate-pulse rounded-3xl bg-muted" />
                <div className="mt-3 h-3 w-2/3 animate-pulse rounded-full bg-muted" />
                <div className="mt-2 h-3 w-1/3 animate-pulse rounded-full bg-muted" />
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="flex flex-col items-center py-20 text-center">
            <h3 className="silk-display text-3xl">No pieces yet</h3>
            <p className="mt-2 text-sm text-muted-foreground">This creator hasn't published anything that's available right now.</p>
            <Link to="/marketplace" className="mt-6 inline-flex h-11 items-center rounded-full bg-card px-6 text-sm font-medium ring-1 ring-border transition-all duration-300 ease-[var(--ease-silk)] hover:bg-primary/15 active:scale-[0.98]">Browse the marketplace</Link>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-x-4 gap-y-9 md:grid-cols-4 md:gap-x-6 md:gap-y-12">
              {products.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
            {hasNextPage && (
              <div className="mt-12 flex justify-center">
                <button
                  onClick={() => { haptics.impactOccurred("light"); void fetchNextPage(); }}
                  disabled={isFetchingNextPage}
                  className="inline-flex h-12 items-center gap-2 rounded-full bg-card px-7 ring-1 ring-border text-sm font-medium transition-all duration-300 ease-[var(--ease-silk)] hover:bg-primary/15 active:scale-[0.98] disabled:opacity-50"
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
  );
}
