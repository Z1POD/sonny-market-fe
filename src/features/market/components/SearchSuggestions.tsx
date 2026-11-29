// src/features/market/components/SearchSuggestions.tsx
//
// Shown instead of a plain "no matches": a "did you mean", a broader search, popular categories and trending pieces.

import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Palette, SearchX } from "lucide-react";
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

  return (
    <div className="space-y-6 py-6">
      <div className="text-center">
        <span className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground"><SearchX className="h-5 w-5" /></span>
        <p className="text-sm font-semibold text-foreground">Nothing found for “{query}”</p>
        <p className="mt-1 text-xs text-muted-foreground">Check the spelling, try a shorter word, or a creator's name.</p>
      </div>

      {(didYouMean || broader) && (
        <div className="flex flex-wrap justify-center gap-2">
          {didYouMean && (
            <button onClick={() => onSearch(didYouMean)} className="rounded-full bg-primary/20 px-4 py-2 text-[13px] font-medium text-foreground ring-1 ring-primary/50 transition active:scale-95">
              Did you mean “{didYouMean}”?
            </button>
          )}
          {broader && (
            <button onClick={() => onSearch(broader)} className="rounded-full bg-muted px-4 py-2 text-[13px] font-medium text-foreground transition active:scale-95">
              Search “{broader}” only
            </button>
          )}
        </div>
      )}

      {(cats.data?.length ?? 0) > 0 && (
        <div>
          <p className="mb-2 text-center text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Browse a category</p>
          <div className="flex flex-wrap justify-center gap-2">
            {cats.data!.slice(0, 8).map((c) => (
              <Link key={c.slug} to="/marketplace" search={{ category: c.slug }} onClick={onNavigate} className="rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-foreground transition active:scale-95">
                {c.name}
              </Link>
            ))}
          </div>
        </div>
      )}

      {trending.length > 0 && (
        <div>
          <p className="mb-2 text-center text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Popular right now</p>
          <ul className="space-y-1">
            {trending.map((p) => (
              <li key={p.id}>
                <Link to="/product/$slug" params={{ slug: p.slug }} onClick={onNavigate} className="flex items-center gap-3 rounded-2xl p-2 transition-colors hover:bg-muted">
                  <span className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-muted">
                    {(p.mockup_url || p.thumbnail_url) && <img src={p.mockup_url || p.thumbnail_url} alt="" className="h-full w-full object-cover" loading="lazy" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">{p.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">{p.store.name}</span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold">{formatPrice(p.retail_price, p.currency)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Link to="/marketplace" hash="make-your-own" onClick={onNavigate} className="mx-auto flex h-11 w-fit items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition active:scale-[0.98]">
        <Palette className="h-4 w-4" /> Can't find it? Design your own
      </Link>
    </div>
  );
}
