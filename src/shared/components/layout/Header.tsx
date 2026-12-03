// src/shared/components/layout/Header.tsx
"use client";

import { Link, useRouterState } from "@tanstack/react-router";
import { Search, ShoppingBag } from "lucide-react";
import { useCart } from "@/features/market/store";
import { useSearchSheet } from "@/features/market/searchStore";
import { UserMenu } from "./UserMenu";
import { useHeroTone } from "@/features/market/lib/ambient";

/** iPhone-style list icon: two rounded bars, the top one longer. */
function ListIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" className={className} aria-hidden>
      <path d="M4 9h16" />
      <path d="M4 15h10" />
    </svg>
  );
}

export function Header() {
  const cartCount = useCart((s) => s.items.reduce((a, b) => a + b.quantity, 0));
  const openCart = useCart((s) => s.openDrawer);
  const openSearch = useSearchSheet((s) => s.setOpen);

  const heroTone = useHeroTone();
  const pathname = useRouterState({ select: (s) => s.location.pathname.replace(/\/+$/, "") || "/" });
  const isHome = pathname === "/marketplace";

  const cartBadge =
    cartCount > 0 ? (
      <span className="tabular absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
        {cartCount}
      </span>
    ) : null;

  /* One header everywhere: round soft icon buttons + centred wordmark. Floats over the stage on the marketplace home;
     on every other page it sits in the flow (large screens only - mobile inner pages draw their own PageHeader). */
  {
    // Over the hero the icons follow the stage's readable tone (white on dark, ink on light).
    const tone = isHome ? heroTone : null;
    const fg = tone === "dark" ? "text-white" : tone === "light" ? "text-neutral-900" : "text-foreground";
    const wash = tone === "dark" ? "bg-white/15" : tone === "light" ? "bg-black/5" : "bg-card/70";
    const round = `relative grid h-11 w-11 place-items-center rounded-full ${wash} ${fg} backdrop-blur-xl transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20`;
    return (
      <header className={isHome ? "pointer-events-none absolute inset-x-0 top-[var(--tg-safe-area-top,0px)] z-50 md:top-0" : "pointer-events-none relative z-50 hidden md:block"}>
        <div className="relative mx-auto flex h-[4.5rem] w-full max-w-[1200px] items-center justify-between px-5 md:h-24 md:px-10">
          <div className="pointer-events-auto flex items-center gap-2">
            
              <UserMenu anchor="header" className={round}>
                <ListIcon className="h-[22px] w-[22px]" />
              </UserMenu>
            
            
              {/* <button aria-label="Search" onClick={() => openSearch(true)} className={`${round} !hidden md:!grid`}>
                <Search className="h-[18px] w-[18px]" strokeWidth={1.5} />
              </button> */}
            
          </div>
          <Link
            to="/marketplace"
            aria-label="M I M O — Market"
            className={`pointer-events-auto absolute left-1/2 -translate-x-1/2 text-[13px] font-medium uppercase tracking-[0.42em] ${fg}`}
          >
            M I M O
          </Link>
          <div className="pointer-events-auto flex items-center gap-2">
            {/* <Link to="/orders" className={`hidden h-11 items-center rounded-full ${wash} px-5 text-sm ${fg} backdrop-blur-xl md:inline-flex`}>
              Orders
            </Link> */}
            
              <button aria-label="Open cart" onClick={openCart} className={round}>
                <ShoppingBag className="h-[18px] w-[18px]" strokeWidth={1.5} />
                {cartBadge}
              </button>
            
          </div>
        </div>
      </header>
    );
  }
}
