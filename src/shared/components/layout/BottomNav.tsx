// src/shared/components/layout/BottomNav.tsx
"use client";

import { UserAvatar } from "@/shared/components/UserAvatar";
import { Link, useRouterState } from "@tanstack/react-router";
import { ShoppingBag, Store as StoreIcon, User as UserIcon } from "lucide-react";
import { useAuthStore } from "@/features/auth/store";
import { useCart } from "@/features/market/store";
import { cn } from "@/lib/utils";
import { UserMenu } from "./UserMenu";

const item =
  "relative flex h-12 items-center justify-center gap-2 rounded-full px-4 text-xs font-medium text-muted-foreground transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15";

function NavLink({ to, label, icon: Icon, pathname }: { to: string; label: string; icon: typeof StoreIcon; pathname: string }) {
  const active = pathname.startsWith(to);
  return (
    <Link
      to={to}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={cn(item, active && "bg-primary/15 text-primary-ink ring-1 ring-primary/30")}
    >
      <Icon className="h-5 w-5" strokeWidth={1.5} />
      {active && <span className="animate-silk-rise">{label}</span>}
    </Link>
  );
}

export function BottomNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const cartCount = useCart((s) => s.items.reduce((a, b) => a + b.quantity, 0));
  const openCart = useCart((s) => s.openDrawer);
  const user = useAuthStore((s) => s.user);

  return (
    <nav
      aria-label="Primary"
      className="pointer-events-none sticky bottom-0 z-30 flex justify-center px-5 pb-[max(0.75rem,var(--tg-safe-area-bottom,0px))] md:hidden"
    >
      <div className="pointer-events-auto silk-bar flex items-center gap-1 rounded-full border p-1.5 shadow-[var(--shadow-silk-lg)]">
        <NavLink to="/marketplace" label="Market" icon={StoreIcon} pathname={pathname} />

        <button onClick={openCart} aria-label="Open cart" className={item}>
          <ShoppingBag className="h-5 w-5" strokeWidth={1.5} />
          {cartCount > 0 && (
            <span className="tabular absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
              {cartCount}
            </span>
          )}
        </button>

        <UserMenu anchor="tab" className={cn(item, "px-3")}>
          {user ? <UserAvatar user={user} className="h-8 w-8 text-[11px]" /> : <UserIcon className="h-5 w-5" strokeWidth={1.5} />}
        </UserMenu>
      </div>
    </nav>
  );
}
