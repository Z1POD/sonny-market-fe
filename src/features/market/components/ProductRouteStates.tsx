// src/features/market/components/ProductRouteStates.tsx
//
// Shared notFound/error UI for the two product-detail route aliases
// (/p/$slug and /product/$slug). Pulled out so the two route files can't
// drift out of sync with each other over time.

import { ArrowRight } from "lucide-react";

const pill =
  "mt-8 inline-flex h-14 items-center gap-3 rounded-full bg-foreground pl-7 pr-2 text-sm font-semibold text-background transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15";

function Arrow() {
  return (
    <span className="grid h-10 w-10 place-items-center rounded-full bg-background/15">
      <ArrowRight className="h-[18px] w-[18px]" strokeWidth={1.5} />
    </span>
  );
}

export function ProductRouteNotFound() {
  return (
    <div className="grid min-h-[70dvh] place-items-center px-6 text-center">
      <div className="animate-silk-rise">
        <div className="mx-auto mb-8 h-24 w-24 rounded-full bg-muted" aria-hidden />
        <h2 className="text-3xl font-medium tracking-tight">Piece not found</h2>
        <p className="mt-3 text-sm text-muted-foreground">It may have been removed or is no longer available.</p>
        <a href="/marketplace" className={pill}>
          Back to marketplace <Arrow />
        </a>
      </div>
    </div>
  );
}

export function ProductRouteError({ error }: { error: Error }) {
  return (
    <div className="grid min-h-[70dvh] place-items-center px-6 text-center">
      <div className="animate-silk-rise">
        <div className="mx-auto mb-8 h-24 w-24 rounded-full bg-muted" aria-hidden />
        <h2 className="text-3xl font-medium tracking-tight">Something went wrong</h2>
        <p className="mt-3 max-w-sm text-sm text-muted-foreground">{error.message}</p>
        <a href="/marketplace" className={pill}>
          Back to marketplace <Arrow />
        </a>
      </div>
    </div>
  );
}
