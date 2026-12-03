// src/shared/components/layout/Header.tsx
"use client";

import { UserAvatar } from "@/shared/components/UserAvatar";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Search,
  Receipt,
  ShoppingBag,
  Store as StoreIcon,
  User as UserIcon,
} from "lucide-react";
import { useAuthStore } from "@/features/auth/store";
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

const NAV = [
  { to: "/marketplace", label: "Market", icon: StoreIcon },
  { to: "/orders", label: "Orders", icon: Receipt },
] as const;

const iconBtn =
  "relative grid h-11 w-11 place-items-center rounded-full text-muted-foreground transition-all duration-300 ease-[var(--ease-silk)] hover:bg-muted hover:text-foreground active:scale-[0.96] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15";

export function Header() {
  const cartCount = useCart((s) => s.items.reduce((a, b) => a + b.quantity, 0));
  const openCart = useCart((s) => s.openDrawer);
  const user = useAuthStore((s) => s.user);
  const openSearch = useSearchSheet((s) => s.setOpen);

  const heroTone = useHeroTone();
  const pathname = useRouterState({ select: (s) => s.location.pathname.replace(/\/+$/, "") || "/" });
  const isHome = pathname === "/marketplace";
  // Large screens: these inner pages use the same airy marketplace header (round icons + centred wordmark), in flow.
  const isAiryPage = /^\/(orders|order\/|notifications|profile|product\/|p\/)/.test(pathname);

  const cartBadge =
    cartCount > 0 ? (
      <span className="tabular absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
        {cartCount}
      </span>
    ) : null;

  /* Marketplace: transparent, floats over the stage. Round soft icon buttons + centred wordmark (mobile and desktop). */
  if (isHome || isAiryPage) {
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
            
            
              <button aria-label="Search" onClick={() => openSearch(true)} className={`${round} !hidden md:!grid`}>
                <Search className="h-[18px] w-[18px]" strokeWidth={1.5} />
              </button>
            
          </div>
          <Link
            to="/marketplace"
            aria-label="M I M O — Market"
            className={`pointer-events-auto absolute left-1/2 -translate-x-1/2 text-[13px] font-medium uppercase tracking-[0.42em] ${fg}`}
          >
            M I M O
          </Link>
          <div className="pointer-events-auto flex items-center gap-2">
            <Link to="/orders" className={`hidden h-11 items-center rounded-full ${wash} px-5 text-sm ${fg} backdrop-blur-xl md:inline-flex`}>
              Orders
            </Link>
            
              <button aria-label="Open cart" onClick={openCart} className={round}>
                <ShoppingBag className="h-[18px] w-[18px]" strokeWidth={1.5} />
                {cartBadge}
              </button>
            
          </div>
        </div>
      </header>
    );
  }

  /* Full: slim translucent silk bar (md+ only; mobile inner pages draw their own PageHeader). */
  return (
    <header className="silk-bar sticky top-[var(--tg-safe-area-top,0px)] z-50 hidden border-b md:block">
      <div className="mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between gap-6 px-10">
        <Link
          to="/marketplace"
          aria-label="M I M O — Market"
          className="text-[13px] font-medium uppercase tracking-[0.42em] text-foreground transition-opacity hover:opacity-70"
        >
          M I M O
        </Link>

        <nav aria-label="Main" className="flex items-center gap-8">
          {NAV.map(({ to, label }) => (
            <Link
              key={to}
              to={to}
              activeProps={{ className: "!text-foreground after:!scale-x-100" }}
              className="relative py-2 text-sm font-normal text-muted-foreground transition-colors duration-300 hover:text-foreground after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-center after:scale-x-0 after:bg-primary after:transition-transform after:duration-300 after:ease-[var(--ease-silk)]"
            >
              {label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1">
          <button aria-label="Search" onClick={() => openSearch(true)} className={iconBtn}>
            <Search className="h-[18px] w-[18px]" strokeWidth={1.5} />
          </button>
          <button aria-label="Open cart" onClick={openCart} className={iconBtn}>
            <ShoppingBag className="h-[18px] w-[18px]" strokeWidth={1.5} />
            {cartBadge}
          </button>
          <UserMenu anchor="header" className={iconBtn}>
            {user ? <UserAvatar user={user} className="h-8 w-8 text-xs" /> : <UserIcon className="h-[18px] w-[18px]" strokeWidth={1.5} />}
          </UserMenu>
        </div>
      </div>
    </header>
  );
}
