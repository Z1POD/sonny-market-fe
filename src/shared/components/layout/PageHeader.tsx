// src/shared/components/layout/PageHeader.tsx
//
// The one top bar every inner page uses (orders, order detail, checkout, notifications, profile, store, product…):
// round back button (browser only; Telegram has its native one) · centred title (optional eyebrow) · optional right slot. It sits BELOW Telegram's own controls
// (top safe-area var) so it never collides with the Telegram header, and the back button always works
// MOBILE ONLY (md+ uses the global desktop Header with its nav). (safeBack verifies history really moved, otherwise goes to the fallback).
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import { safeBack } from "@/shared/lib/navigation";
import { useShowWebBack } from "@/shared/hooks/use-telegram";

interface Props {
  title?: ReactNode;
  eyebrow?: string;
  /** Override the default history-back (e.g. checkout asks before leaving). */
  onBack?: () => void;
  /** Where Back goes when there is no history (deep link / notification). */
  backFallback?: string;
  right?: ReactNode;
  /** Floats over a hero/stage (no blur bar, transparent) instead of the pinned translucent bar. */
  overlay?: boolean;
  className?: string;
}

export const roundBtn =
  "relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-card/70 text-foreground ring-1 ring-border backdrop-blur-xl transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20";

export function PageHeader({ title, eyebrow, onBack, backFallback = "/marketplace", right, overlay, className }: Props) {
  const router = useRouter();
  const back = onBack ?? (() => safeBack(router, backFallback));
  const showBack = useShowWebBack();
  // In Telegram the native Back button is the back control: an empty bar is not drawn, only the top inset is kept.
  if (!showBack && !title && !eyebrow && !right) {
    return overlay ? null : <div aria-hidden className="shrink-0 pt-[calc(var(--tg-safe-area-top,0px)+0.5rem)] md:hidden" />;
  }
  return (
    <header
      className={cn(
        "z-30 w-full pt-[var(--tg-safe-area-top,0px)] md:hidden",
        overlay ? "pointer-events-none absolute inset-x-0 top-0" : "silk-bar sticky top-0 shrink-0 border-b",
        className,
      )}
    >
      <div className="mx-auto grid h-16 w-full max-w-[1200px] grid-cols-[2.75rem_1fr_auto] items-center gap-2 px-4 md:px-10">
        {showBack ? (
          <button type="button" aria-label="Back" onClick={back} className={cn(roundBtn, "pointer-events-auto")}>
            <ArrowLeft className="h-[18px] w-[18px]" strokeWidth={1.5} />
          </button>
        ) : (
          <span aria-hidden />
        )}
        <div className="min-w-0 text-center">
          {eyebrow && <p className="silk-eyebrow truncate">{eyebrow}</p>}
          {title && <h1 className="truncate text-[15px] font-medium tracking-tight text-foreground">{title}</h1>}
        </div>
        <div className="pointer-events-auto flex min-w-[2.75rem] items-center justify-end gap-2">{right}</div>
      </div>
    </header>
  );
}
