// src/features/market/components/SearchSuggestions.tsx
//
// Shown instead of a plain "no matches": a "did you mean", a broader search, popular categories and trending pieces.

import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Palette } from "lucide-react";
import { formatPrice } from "@/lib/format";
import { marketApi } from "../api";
import { categoriesQuery, homepageQuery } from "../queries";

function distance(a: string, b: string): number {
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 3) return 99;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n]!;
}

/** Closest known title / creator name (or one of its words) within a small edit distance. */
export function closestTerm(query: string, terms: string[]): string | null {
  const q = query.toLowerCase().trim();
  if (q.length < 3) return null;
  let best: { term: string; d: number } | null = null;
  for (const term of terms) {
    for (const cand of [term, ...term.split(/\s+/)]) {
      const c = cand.toLowerCase();
      if (c.length < 3 || c === q) continue;
      const d = distance(q, c);
      const limit = q.length <= 4 ? 1 : 2;
      if (d <= limit && (!best || d < best.d)) best = { term: cand, d };
    }
  }
  return best?.term ?? null;
}

interface Props {
  query: string;
  /** Run a search for another term. */
  onSearch: (term: string) => void;
  /** Called before following a link (e.g. to close the search sheet). */
  onNavigate?: () => void;
}

export function SearchSuggestions({ query, onSearch, onNavigate }: Props) {
  const terms = useQuery({ queryKey: ["market", "suggestion-terms"], queryFn: marketApi.suggestionTerms, staleTime: 120_000 });
  const cats = useQuery(categoriesQuery());
  const home = useQuery(homepageQuery());

  const didYouMean = closestTerm(query, terms.data ?? []);
  const firstWord = query.trim().split(/\s+/)[0] ?? "";
  const broader = query.trim().includes(" ") && firstWord.length >= 3 ? firstWord : null;
  const trending = (home.data?.trending.products ?? home.data?.new_arrivals.products ?? []).slice(0, 4);

  const label = "silk-eyebrow mb-3 text-center";
  return (
    <div className="space-y-10 py-10">
      <div className="text-center">
        <p className="text-2xl font-medium tracking-tight">Nothing found for “{query}”</p>
        <p className="mt-2 text-sm text-muted-foreground">Check the spelling, try a shorter word, or a creator's name.</p>
      </div>

      {(didYouMean || broader) && (
        <div className="flex flex-wrap justify-center gap-2">
          {didYouMean && (
            <button onClick={() => onSearch(didYouMean)} className="h-11 rounded-full bg-muted px-5 text-sm font-medium text-foreground ring-1 ring-primary/40 transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.98]">
              Did you mean “{didYouMean}”?
            </button>
          )}
          {broader && (
            <button onClick={() => onSearch(broader)} className="h-11 rounded-full bg-muted px-5 text-sm font-medium text-foreground transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.98]">
              Search “{broader}” only
            </button>
          )}
        </div>
      )}

      {(cats.data?.length ?? 0) > 0 && (
        <div>
          <p className={label}>Browse a category</p>
          <div className="flex flex-wrap justify-center gap-2">
            {cats.data!.slice(0, 8).map((c) => (
              <Link key={c.slug} to="/marketplace" search={{ category: c.slug }} onClick={onNavigate} className="inline-flex h-11 items-center rounded-full border border-border bg-card px-5 text-sm font-normal text-foreground transition-all duration-300 ease-[var(--ease-silk)] hover:bg-primary/15 active:scale-[0.98]">
                {c.name}
              </Link>
            ))}
          </div>
        </div>
      )}

      {trending.length > 0 && (
        <div>
          <p className={label}>Popular right now</p>
          <ul className="space-y-1">
            {trending.map((p) => (
              <li key={p.id}>
                <Link to="/product/$slug" params={{ slug: p.slug }} onClick={onNavigate} className="flex items-center gap-4 rounded-2xl p-2 transition-colors hover:bg-muted">
                  <span className="h-16 w-14 shrink-0 overflow-hidden rounded-2xl bg-[color-mix(in_oklab,var(--color-primary)_9%,var(--color-muted))]">
                    {(p.mockup_url || p.thumbnail_url) && <img src={p.mockup_url || p.thumbnail_url} alt="" className="h-full w-full object-cover" loading="lazy" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium tracking-tight">{p.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">{p.store.name}</span>
                  </span>
                  <span className="tabular shrink-0 text-sm font-medium">{p.kind === "blank" && p.retail_price ? "From " : ""}{formatPrice(p.retail_price, p.currency)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Link to="/marketplace" hash="make-your-own" onClick={onNavigate} className="mx-auto flex h-14 w-fit items-center gap-2 rounded-full bg-foreground px-8 text-sm font-medium text-background transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.98]">
        <Palette className="h-[18px] w-[18px]" strokeWidth={1.5} /> Can't find it? Design your own
      </Link>
    </div>
  );
}
