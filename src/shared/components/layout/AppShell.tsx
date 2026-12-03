"use client";
import { useEffect, useRef } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { useCheckoutStore } from "@/features/checkout/store";
import type { ReactNode } from "react";
import { useTelegram } from "@/shared/hooks/use-telegram";
import { cn } from "@/lib/utils";
import { Header } from "./Header";
import { BottomNav } from "./BottomNav";
import { CartDrawer } from "@/features/market/components/CartDrawer";
import { SearchSheet } from "@/features/market/components/SearchSheet";
import { useTheme, applyThemeClass } from "@/shared/stores/theme-store";

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const isStudio = location.pathname.startsWith("/studio");
  const isProductDetail = location.pathname.startsWith("/product/") || location.pathname.startsWith("/p/");
  const isCheckoutPage = location.pathname.startsWith("/checkout");
  const isOrderPage = location.pathname.startsWith("/order/");
  const isNotificationsPage = location.pathname.startsWith("/notifications");
  // Studio, product, checkout and order pages draw their own top bar and have no bottom nav.
  const isMinimal = isStudio || isProductDetail || isCheckoutPage || isOrderPage || isNotificationsPage;
  const navigate = useNavigate();

  // Checkout is a page: starting it from anywhere (studio, cart) navigates there, and leaving the page clears it.
  const checkoutOpen = useCheckoutStore((s) => s.isOpen);
  const resetCheckout = useCheckoutStore((s) => s.reset);
  useEffect(() => {
    if (checkoutOpen && !location.pathname.startsWith("/checkout")) navigate({ to: "/checkout" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkoutOpen]);
  const prevPath = useRef(location.pathname);
  useEffect(() => {
    if (prevPath.current.startsWith("/checkout") && !location.pathname.startsWith("/checkout")) resetCheckout();
    prevPath.current = location.pathname;
  }, [location.pathname, resetCheckout]);

  const {
    isTelegram,
    isFullscreen,
    disableVerticalSwipes,
    enableVerticalSwipes,
  } = useTelegram();

  const themeMode = useTheme((s) => s.mode);
  useEffect(() => {
    applyThemeClass(themeMode);
  }, [themeMode]);

  useEffect(() => {
    // Studio (canvas gestures) and the product page (3D viewer drags) must not let a swipe-down close/minimize the app.
    if (!isTelegram || !(isStudio || isProductDetail)) return;
    disableVerticalSwipes();
    return () => enableVerticalSwipes();
  }, [isTelegram, isStudio, isProductDetail, disableVerticalSwipes, enableVerticalSwipes]);

  // Only the marketplace home relies on the shell for the Telegram top inset (its hero pulls itself back up with a
  // negative margin so the stage runs under Telegram's header). Every other mobile page draws a PageHeader (or its own
  // floating controls) that applies var(--tg-safe-area-top) itself, so padding here as well would double it.
  const isHome = location.pathname.replace(/\/+$/, "") === "/marketplace";
  const applySafeAreaTop = isTelegram && isFullscreen && isHome;

  return (
    <div
      className={cn(
        "flex min-h-dvh flex-col bg-background font-normal text-foreground selection:bg-primary/20",
        applySafeAreaTop && "pt-[var(--tg-safe-area-top)] md:pt-0"
      )}
    >
      {/* Mobile: the global Header is only the marketplace home bar (inner pages draw a PageHeader). md+: the same header everywhere but the studio and the product page (which has its own back/bag controls). */}
      {!isStudio && !isProductDetail && <Header />}

      <main className="flex-1">{children}</main>

      {!isMinimal && !isHome && <BottomNav />}

      <SearchSheet />
      <CartDrawer />
    </div>
  );
}