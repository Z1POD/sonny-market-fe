import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Search, X } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { formatPrice } from "@/lib/format";
import { marketApi } from "../api";
import { useSearchSheet } from "../searchStore";
import { SearchSuggestions } from "./SearchSuggestions";
import type { ProductListItem } from "../types";

const MIN_CHARS = 2;

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Search field + live results from the published marketplace (and customizable blanks). */
export function SearchSheet() {
  const open = useSearchSheet((s) => s.open);
  const setOpen = useSearchSheet((s) => s.setOpen);
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const q = useDebounced(text.trim(), 250);
  const inputRef = useRef<HTMLInputElement>(null);
  const enabled = open && q.length >= MIN_CHARS;

  const published = useQuery({
    queryKey: ["market", "search", "published", q],
    queryFn: () => marketApi.listProducts({ q, page_size: 8 }),
    enabled,
    staleTime: 30_000,
  });
  const blanks = useQuery({
    queryKey: ["market", "search", "blanks", q],
    queryFn: () => marketApi.listBlanks({ q, page_size: 4 }),
    enabled,
    staleTime: 30_000,
  });

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 150);
    else setText("");
  }, [open]);

  const pub = published.data?.products ?? [];
  const blk = blanks.data?.products ?? [];
  const loading = enabled && (published.isFetching || blanks.isFetching) && pub.length + blk.length === 0;
  const empty = enabled && !loading && pub.length + blk.length === 0;

  // Creators whose name matches: one chip each, straight to their storefront.
  const creators = (() => {
    const seen = new Map<string, ProductListItem["store"]>();
    for (const p of pub) if (p.store.slug && p.store.name.toLowerCase().includes(q.toLowerCase())) seen.set(p.store.slug, p.store);
    return [...seen.values()].slice(0, 3);
  })();

  const go = (item: ProductListItem) => {
    setOpen(false);
    if (item.kind === "blank") void navigate({ to: "/studio", search: { blank: item.slug } });
    else void navigate({ to: "/product/$slug", params: { slug: item.slug } });
  };
  const seeAll = () => {
    setOpen(false);
    void navigate({ to: "/marketplace", search: { q } });
  };

  const row = (item: ProductListItem, hint?: string) => (
    <li key={`${item.kind ?? "p"}-${item.id}`}>
      <button onClick={() => go(item)} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left transition-colors hover:bg-muted">
        <span className="h-16 w-14 shrink-0 overflow-hidden rounded-2xl bg-[color-mix(in_oklab,var(--color-primary)_9%,var(--color-muted))]">
          {(item.mockup_url || item.thumbnail_url) && <img src={item.mockup_url || item.thumbnail_url} alt="" className="h-full w-full object-cover" loading="lazy" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium tracking-tight text-foreground">{item.title}</span>
          <span className="block truncate text-xs text-muted-foreground">{hint ?? item.store?.name}</span>
        </span>
        <span className="shrink-0 tabular text-sm font-medium text-foreground">{item.kind === "blank" && item.retail_price ? "From " : ""}{formatPrice(item.retail_price, item.currency)}</span>
      </button>
    </li>
  );

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent side="bottom" className="mx-auto flex h-[85dvh] max-w-2xl flex-col gap-3 rounded-t-[36px] border-border bg-background p-0 md:h-[70dvh]">
        <SheetTitle className="sr-only">Search</SheetTitle>
        <SheetDescription className="sr-only">Search products in the marketplace</SheetDescription>
        <form
          onSubmit={(e) => { e.preventDefault(); if (text.trim().length >= MIN_CHARS) { setOpen(false); void navigate({ to: "/marketplace", search: { q: text.trim() } }); } }}
          className="ml-5 mr-16 mt-5 flex items-center gap-3 rounded-full bg-card px-4 ring-1 ring-border focus-within:ring-primary/50"
        >
          <Search className="h-[18px] w-[18px] shrink-0 text-muted-foreground" strokeWidth={1.5} />
          <input
            ref={inputRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Search designs, products, creators…"
            enterKeyHint="search"
            className="h-12 flex-1 bg-transparent text-base font-normal text-foreground outline-none placeholder:text-muted-foreground"
          />
          {text && (
            <button type="button" aria-label="Clear" onClick={() => { setText(""); inputRef.current?.focus(); }} className="grid h-11 w-11 place-items-center rounded-full bg-muted text-muted-foreground">
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          )}
        </form>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-2">
          {q.length < MIN_CHARS ? (
            <p className="py-14 text-center text-sm text-muted-foreground">Type at least {MIN_CHARS} letters to search.</p>
          ) : loading ? (
            <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" strokeWidth={1.5} /></div>
          ) : empty ? (
            <SearchSuggestions query={q} onSearch={(t) => setText(t)} onNavigate={() => setOpen(false)} />
          ) : (
            <>
              {/* Customize-first: blanks lead, creators' ready-made pieces follow. */}
              {blk.length > 0 && (
                <>
                  <h3 className="silk-eyebrow px-2 pb-2 pt-2">Customize a blank</h3>
                  <ul className="space-y-1">{blk.map((p) => row(p, "Open in studio"))}</ul>
                </>
              )}
              {creators.length > 0 && (
                <>
                  <h3 className="silk-eyebrow px-2 pb-2 pt-6">Creators</h3>
                  <ul className="space-y-1">
                    {creators.map((c) => (
                      <li key={c.slug}>
                        <button onClick={() => { setOpen(false); void navigate({ to: "/store/$storeId", params: { storeId: c.slug } }); }} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left transition-colors hover:bg-muted">
                          <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full bg-muted silk-display text-xl text-primary-ink">
                            {c.logo_url ? <img src={c.logo_url} alt="" className="h-full w-full object-cover" /> : c.name.slice(0, 1).toUpperCase()}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium tracking-tight text-foreground">{c.name}</span>
                            <span className="block text-xs text-muted-foreground">Creator store</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {pub.length > 0 && (
                <>
                  <h3 className="silk-eyebrow px-2 pb-2 pt-6">Creators’ collection</h3>
                  <ul className="space-y-1">{pub.map((p) => row(p))}</ul>
                </>
              )}
              <button onClick={seeAll} className="mt-6 flex h-14 w-full items-center justify-center rounded-full bg-foreground text-sm font-medium text-background transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.98]">
                See all results for “{q}”
              </button>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
