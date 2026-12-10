import { useEffect } from "react";
import { appSource } from "@/shared/lib/app-source";
import { startWishlistSync } from "@/features/wishlist/store";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  createRootRouteWithContext,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { Toaster } from "@/components/ui/sonner";

import { useTelegram, useTelegramBackButton } from "@/shared/hooks/use-telegram";
import { sendVisitBeacon } from "@/features/tracking/beacon";
import { useTelegramLaunch } from "@/features/auth/hooks/useTelegramLaunch";
import { OverlayRoot } from "@/shared/components/overlay/OverlayRoot";
import { NotFoundPage } from "@/shared/components/NotFoundPage";
import { ErrorPage } from "@/shared/components/ErrorPage";
import { RouteProgressBar } from "@/shared/components/RouteProgressBar";
import appCss from "../styles.css?url";

// Environment-derived config (only what changes per environment)

const APP_URL = import.meta.env.VITE_APP_URL ?? "https://google.com";
const MINIAPP_HANDLE = import.meta.env.VITE_MINIAPP_HANDLE ?? "BotFather";

const OG_IMAGE = `${APP_URL}/og-image.jpg`;

// SEO & Meta

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient;
}>()({
  head: () => ({
    meta: [
      // Charset & viewport
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, viewport-fit=cover",
      },

      // Primary
      { title: "M I M O — Personalized Apparel & Products" },
      {
        name: "description",
        content:
          "Shop curated apparel designs or customize your own in 3D. Delivered with ease.",
      },
      { name: "theme-color", content: "#000000" },
      { name: "color-scheme", content: "dark light" },

      // Robots
      { name: "robots", content: "index, follow, max-image-preview:large" },

      // Open Graph
      { property: "og:title", content: "M I M O — Personalized Apparel & Products" },
      {
        property: "og:description",
        content: "Configure premium apparel in 3D. Quietly luxurious.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: APP_URL },
      { property: "og:image", content: OG_IMAGE },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:site_name", content: "M I M O" },
      { property: "og:locale", content: "en_US" },

      // Twitter
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@M_I_M_Oapp" },
      { name: "twitter:title", content: "M I M O — Personalized Apparel & Products" },
      {
        name: "twitter:description",
        content: "Configure premium apparel in 3D. Quietly luxurious.",
      },
      { name: "twitter:image", content: OG_IMAGE },

      // Apple / iOS
      { name: "apple-mobile-web-app-capable", content: "yes" },
      {
        name: "apple-mobile-web-app-status-bar-style",
        content: "black-translucent",
      },
      { name: "apple-mobile-web-app-title", content: "M I M O" },
      { name: "format-detection", content: "telephone=no" },

      // Microsoft
      { name: "msapplication-TileColor", content: "#000000" },
      { name: "msapplication-config", content: "/browserconfig.xml" },

      // Telegram
      { name: "telegram:bot", content: `@${MINIAPP_HANDLE}` },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600&family=Inter:wght@300;400;500;600&display=swap" },
      { rel: "preconnect", href: "https://telegram.org" },
      { rel: "canonical", href: APP_URL },
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "manifest", href: "/site.webmanifest" },
    ],
    scripts: [
      { src: "https://telegram.org/js/telegram-web-app.js" },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: "Zonic",
          description:
            "Shop curated apparel designs or customize your own in 3D.",
          url: APP_URL,
          applicationCategory: "ShoppingApplication",
          operatingSystem: "Any",
          offers: {
            "@type": "Offer",
            price: "0",
            priceCurrency: "ETB",
          },
          author: {
            "@type": "Organization",
            name: "M I M O",
            url: APP_URL,
          },
        }),
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: () => <NotFoundPage />,
  errorComponent: ({ error, reset }) => <ErrorPage error={error} reset={reset} />,
});

// Shell

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

// Root Component

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  useTelegram();
  useTelegramBackButton();
  useTelegramLaunch();

  useEffect(() => { startWishlistSync(); }, []);

  // Inside Telegram, block the long-press / right-click image menu (it exposes the raw media address).
  useEffect(() => {
    if (appSource() !== "miniapp") return;
    const block = (e: Event) => {
      const t = e.target as Element | null;
      if (t && (t.tagName === "IMG" || t.tagName === "CANVAS" || t.tagName === "VIDEO" || t.closest?.("img,canvas,video"))) e.preventDefault();
    };
    document.addEventListener("contextmenu", block);
    document.addEventListener("dragstart", block);
    return () => { document.removeEventListener("contextmenu", block); document.removeEventListener("dragstart", block); };
  }, []);

  // One visit beacon per load, a moment after start so the session (if any) is already restored.
  useEffect(() => {
    const t = setTimeout(sendVisitBeacon, 2500);
    return () => clearTimeout(t);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <RouteProgressBar />
      <Outlet />
      <OverlayRoot />
      <Toaster position="bottom-center" offset="52px" />
    </QueryClientProvider>
  );
}