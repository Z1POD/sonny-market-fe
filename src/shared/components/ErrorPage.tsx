/**
 * src/shared/components/ErrorPage.tsx
 *
 * Calm error boundary with recovery options.
 */

import { useRouter } from "@tanstack/react-router";
import { stageGradient } from "@/features/market/lib/ambient";
import { RotateCcw, Home } from "lucide-react";
import { InkCta } from "@/shared/components/InkCta";
import { Button } from "@/components/ui/button";

interface ErrorPageProps {
  error: Error;
  reset: () => void;
}

export function ErrorPage({ error, reset }: ErrorPageProps) {
  const router = useRouter();

  const handleRetry = () => {
    router.invalidate();
    reset();
  };

  return (
    <div className="flex min-h-dvh items-center justify-center px-5 pt-[var(--tg-safe-area-top,0px)]" style={{ background: stageGradient(null) }}>
      <div className="max-w-md text-center">
        <p className="silk-eyebrow animate-silk-rise">Error</p>
        <h1 className="silk-display animate-silk-rise mt-4 text-[40px] text-foreground sm:text-5xl" style={{ animationDelay: "60ms" }}>
          Something went wrong
        </h1>
        <p className="animate-silk-rise mt-4 text-sm font-normal leading-relaxed text-muted-foreground" style={{ animationDelay: "120ms" }}>
          {error.message || "An unexpected error occurred. We're working on a fix."}
        </p>

        {process.env.NODE_ENV === "development" && (
          <details className="mt-6 text-left">
            <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground">Stack trace</summary>
            <pre className="mt-2 max-h-40 overflow-auto rounded-2xl border border-border bg-card p-3 text-[11px] text-muted-foreground">
              {error.stack}
            </pre>
          </details>
        )}

        <div className="animate-silk-rise mt-10 flex flex-wrap justify-center gap-3" style={{ animationDelay: "180ms" }}>
          <InkCta onClick={handleRetry} icon={<RotateCcw className="h-[18px] w-[18px]" strokeWidth={1.5} />} className="w-auto min-w-[220px]">Try again</InkCta>
          <Button size="lg" variant="outline" className="h-14" asChild>
            <a href="/marketplace">
              <Home className="h-[18px] w-[18px]" strokeWidth={1.5} />
              Go home
            </a>
          </Button>
        </div>
      </div>
    </div>
  );
}
