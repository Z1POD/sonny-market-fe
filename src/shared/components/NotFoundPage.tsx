/**
 * src/shared/components/NotFoundPage.tsx
 *
 * Calm 404 page.
 */

import { useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { InkCta } from "@/shared/components/InkCta";
import { stageGradient } from "@/features/market/lib/ambient";
import { Button } from "@/components/ui/button";

export function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <div className="flex min-h-dvh items-center justify-center px-5 pt-[var(--tg-safe-area-top,0px)]" style={{ background: stageGradient(null) }}>
      <div className="max-w-md text-center">
        <p className="silk-eyebrow animate-silk-rise">404</p>
        <h2 className="silk-display animate-silk-rise mt-4 text-[44px] text-foreground sm:text-6xl" style={{ animationDelay: "60ms" }}>
          Page not found
        </h2>
        <p className="animate-silk-rise mt-4 text-sm font-normal leading-relaxed text-muted-foreground" style={{ animationDelay: "120ms" }}>
          This piece seems to have left the collection. Let's get you back to the marketplace.
        </p>
        <div className="animate-silk-rise mt-10 flex flex-wrap justify-center gap-3" style={{ animationDelay: "180ms" }}>
          <InkCta onClick={() => void navigate({ to: "/marketplace" })} className="w-auto min-w-[240px]">Back to marketplace</InkCta>
          <Button size="lg" variant="outline" className="h-14" onClick={() => window.history.back()}>
            <ArrowLeft className="h-[18px] w-[18px]" strokeWidth={1.5} />
            Go back
          </Button>
        </div>
      </div>
    </div>
  );
}
