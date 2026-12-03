// src/shared/hooks/use-telegram.ts



import { closeTopBackLayer, hasBackLayer, useHasBackLayer } from "@/shared/lib/back-stack";
import { useCallback, useEffect, useState } from "react";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { isPaymentBlocked } from "@/features/payment/blockStore";
import { previousPageHref, safeBack, trackNavigationTrail } from "@/shared/lib/navigation";

// Types for Telegram WebApp

interface StoryWidgetLink {
  url: string;
  name?: string;
}

interface StoryShareParams {
  text?: string;
  widget_link?: StoryWidgetLink;
}

interface TelegramWebApp {
  initDataUnsafe?: {
    user?: {
      id: number;
      first_name: string;
      last_name?: string;
      username?: string;
      language_code?: string;
    };
    start_param?: string;
    auth_date?: number;
    hash?: string;
    query_id?: string;
  };
  initData: string;
  ready: () => void;
  expand: () => void;
  close: () => void;
  enableClosingConfirmation: () => void;
  disableClosingConfirmation: () => void;
  isClosingConfirmationEnabled?: boolean;
  setHeaderColor: (color: string) => void;
  setBackgroundColor: (color: string) => void;
  headerColor?: string;
  backgroundColor?: string;
  HapticFeedback?: {
    impactOccurred: (style: "light" | "medium" | "heavy" | "rigid" | "soft") => void;
    notificationOccurred: (type: "error" | "success" | "warning") => void;
    selectionChanged: () => void;
  };
  shareToStory?: (mediaUrl: string, params?: StoryShareParams) => void;
  openTelegramLink: (url: string) => void;
  openLink: (url: string, options?: { try_instant_view?: boolean }) => void;
  sendData: (data: string) => void;
  switchInlineQuery: (query: string, chooseChatTypes?: string[]) => void;
  showPopup: (params: {
    title?: string;
    message: string;
    buttons?: Array<{ id?: string; type?: string; text: string }>;
  }) => void;
  showAlert: (message: string, callback?: () => void) => void;
  showConfirm: (message: string, callback?: (confirmed: boolean) => void) => void;
  isVersionAtLeast: (version: string) => boolean;
  MainButton: {
    text: string;
    color: string;
    textColor: string;
    isVisible: boolean;
    isActive: boolean;
    isProgressVisible: boolean;
    setText: (text: string) => void;
    onClick: (callback: () => void) => void;
    offClick: (callback: () => void) => void;
    show: () => void;
    hide: () => void;
    enable: () => void;
    disable: () => void;
    showProgress: (leaveActive: boolean) => void;
    hideProgress: () => void;
    setParams: (params: {
      text?: string;
      color?: string;
      text_color?: string;
      is_active?: boolean;
      is_visible?: boolean;
    }) => void;
  };
  BackButton: {
    isVisible: boolean;
    onClick: (callback: () => void) => void;
    offClick: (callback: () => void) => void;
    show: () => void;
    hide: () => void;
  };
  themeParams: {
    bg_color?: string;
    text_color?: string;
    hint_color?: string;
    link_color?: string;
    button_color?: string;
    button_text_color?: string;
    secondary_bg_color?: string;
  };
  platform: string;
  version: string;
  colorScheme: "light" | "dark";
  isExpanded: boolean;
  viewportHeight: number;
  viewportStableHeight: number;
  safeAreaInset: {
    top: number;
    bottom: number;
    left: number;
    right: number;
  };
  contentSafeAreaInset: {
    top: number;
    bottom: number;
    left: number;
    right: number;
  };
  onEvent: (eventType: string, callback: (...args: any[]) => void) => void;
  offEvent: (eventType: string, callback: (...args: any[]) => void) => void;
  /** Bot API 7.7+ — true fullscreen mode (distinct from `isExpanded`) */
  isFullscreen?: boolean;
  requestFullscreen?: () => void;
  exitFullscreen?: () => void;
  /** Bot API 7.7+ — prevent/allow swipe-down-to-close */
  enableVerticalSwipes?: () => void;
  disableVerticalSwipes?: () => void;
}

interface TelegramWindow extends Window {
  Telegram?: {
    WebApp: TelegramWebApp;
  };
}

function hasTelegramLaunchSignal(): boolean {
  if (typeof window === "undefined") return false;
  if ((window as unknown as TelegramWindow).Telegram?.WebApp) return true;
  return (
    window.location.hash.includes("tgWebApp") ||
    window.location.search.includes("tgWebApp")
  );
}
/**
 * Writes --tg-safe-area-top/bottom on <html>. In Telegram fullscreen the top inset is the system safe area plus
 * Telegram's own header (content safe area); otherwise 0. Called from the event handlers so it is always fresh.
 */
function applySafeAreaVars(tg: TelegramWebApp) {
  if (typeof document === "undefined") return;
  const fs = !!tg.isFullscreen;
  const top = fs ? (tg.safeAreaInset?.top ?? 0) + (tg.contentSafeAreaInset?.top ?? 0) : 0;
  const bottom = fs ? (tg.safeAreaInset?.bottom ?? 0) : 0;
  const root = document.documentElement;
  root.style.setProperty("--tg-safe-area-top", `${top}px`);
  root.style.setProperty("--tg-safe-area-bottom", `${bottom}px`);
}

// Hook

export function useTelegram() {
  const [tg, setTg] = useState<TelegramWebApp | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isTelegram, setIsTelegram] = useState(() => hasTelegramLaunchSignal());
  // Bumped on every safe-area / fullscreen / viewport event so the insets below are re-read.
  const [, setInsetTick] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const telegram = (window as unknown as TelegramWindow).Telegram?.WebApp;
    if (!telegram) {
      setIsTelegram(false);
      return;
    }

    setTg(telegram);
    telegram.ready();
    telegram.expand();
    setIsReady(true);

    const hasInitData = !!telegram.initDataUnsafe?.user;
    const hasInitDataString = !!telegram.initData && telegram.initData.length > 0;
    setIsTelegram(hasInitData || hasInitDataString);

    setIsFullscreen(!!telegram.isFullscreen);
    applySafeAreaVars(telegram);
    const onChange = () => {
      setIsFullscreen(!!telegram.isFullscreen);
      setInsetTick((n) => n + 1);
      applySafeAreaVars(telegram);
    };
    const events = ["fullscreenChanged", "safeAreaChanged", "contentSafeAreaChanged"];
    events.forEach((e) => telegram.onEvent?.(e, onChange));
    return () => events.forEach((e) => telegram.offEvent?.(e, onChange));
  }, []);

  const isShareToStoryAvailable = useCallback(() => {
    return !!tg?.shareToStory;
  }, [tg]);


  /**
   * Opens the native Telegram story editor.
   *
   * @param mediaUrl - HTTPS URL of the media (image/video)
   * @param params - StoryShareParams: { text?, widget_link?: { url, name? } }
   */
  const shareToStory = useCallback(
    (mediaUrl: string, params?: StoryShareParams) => {
      if (!tg?.shareToStory) {
        console.warn("shareToStory not available");
        return;
      }
      tg.shareToStory(mediaUrl, params);
    },
    [tg]
  );

  const openTelegramLink = useCallback(
    (url: string) => {
      tg?.openTelegramLink?.(url);
    },
    [tg]
  );

  const openLink = useCallback(
    (url: string, options?: { try_instant_view?: boolean }) => {
      tg?.openLink?.(url, options);
    },
    [tg]
  );

  const showPopup = useCallback(
    (params: { title?: string; message: string; buttons?: Array<{ id?: string; type?: string; text: string }> }) => {
      tg?.showPopup?.(params);
    },
    [tg]
  );

  const showAlert = useCallback(
    (message: string, callback?: () => void) => {
      tg?.showAlert?.(message, callback);
    },
    [tg]
  );

  const showConfirm = useCallback(
    (message: string): Promise<boolean> => {
      return new Promise((resolve) => {
        if (!tg?.showConfirm) {
          resolve(false);
          return;
        }
        tg.showConfirm(message, (confirmed) => resolve(confirmed));
      });
    },
    [tg]
  );

  const ready = useCallback(() => {
    tg?.ready?.();
  }, [tg]);

  const expand = useCallback(() => {
    tg?.expand?.();
  }, [tg]);

  const close = useCallback(() => {
    tg?.close?.();
  }, [tg]);

  const enableClosingConfirmation = useCallback(() => {
    tg?.enableClosingConfirmation?.();
  }, [tg]);

  const disableClosingConfirmation = useCallback(() => {
    tg?.disableClosingConfirmation?.();
  }, [tg]);

  const setHeaderColor = useCallback(
    (color: string) => {
      tg?.setHeaderColor?.(color);
    },
    [tg]
  );

  const setBackgroundColor = useCallback(
    (color: string) => {
      tg?.setBackgroundColor?.(color);
    },
    [tg]
  );

  /** Enter true fullscreen mode (Bot API 7.7+). */
  const requestFullscreen = useCallback(() => {
    tg?.requestFullscreen?.();
  }, [tg]);

  /** Exit true fullscreen mode (Bot API 7.7+). */
  const exitFullscreen = useCallback(() => {
    tg?.exitFullscreen?.();
  }, [tg]);

  /** Disable vertical swipe-to-close gesture (Bot API 7.7+). Safe to call on older versions. */
  const disableVerticalSwipes = useCallback(() => {
    tg?.disableVerticalSwipes?.();
  }, [tg]);

  /** Re-enable vertical swipe-to-close gesture (Bot API 7.7+). */
  const enableVerticalSwipes = useCallback(() => {
    tg?.enableVerticalSwipes?.();
  }, [tg]);

  /** Send data back to the bot (triggers the `web_app_data` update). */
  const sendData = useCallback(
    (data: string) => {
      tg?.sendData?.(data);
    },
    [tg]
  );

  const switchInlineQuery = useCallback(
    (query: string, chooseChatTypes?: string[]) => {
      tg?.switchInlineQuery?.(query, chooseChatTypes);
    },
    [tg]
  );

  const isVersionAtLeast = useCallback(
    (version: string) => {
      return tg?.isVersionAtLeast?.(version) ?? false;
    },
    [tg]
  );

  return {
    tg,
    isReady,
    isTelegram,
    isFullscreen,
    isShareToStoryAvailable,
    shareToStory,
    openTelegramLink,
    openLink,
    showPopup,
    showAlert,
    showConfirm,
    ready,
    expand,
    close,
    enableClosingConfirmation,
    disableClosingConfirmation,
    setHeaderColor,
    setBackgroundColor,
    requestFullscreen,
    exitFullscreen,
    disableVerticalSwipes,
    enableVerticalSwipes,
    sendData,
    switchInlineQuery,
    isVersionAtLeast,
    themeParams: tg?.themeParams,
    platform: tg?.platform,
    version: tg?.version,
    colorScheme: tg?.colorScheme,
    isExpanded: tg?.isExpanded,
    viewportHeight: tg?.viewportHeight,
    viewportStableHeight: tg?.viewportStableHeight,
    safeAreaInset: tg?.safeAreaInset,
    contentSafeAreaInset: tg?.contentSafeAreaInset,
    headerColor: tg?.headerColor,
    backgroundColor: tg?.backgroundColor,
    isClosingConfirmationEnabled: tg?.isClosingConfirmationEnabled,
    MainButton: tg?.MainButton,
    BackButton: tg?.BackButton,
  };
}

// Standalone utilities
// Useful outside React components (e.g. in plain event handlers or utils files).

export function getTelegramWebApp(): TelegramWebApp | null {
  if (typeof window === "undefined") return null;
  return (window as unknown as TelegramWindow).Telegram?.WebApp ?? null;
}

export function isTelegramMiniApp(): boolean {
  const tg = getTelegramWebApp();
  if (!tg) return false;
  const hasInitData = !!tg.initData && tg.initData.length > 0;
  const hasInitDataUser = !!tg.initDataUnsafe?.user;
  return hasInitData || hasInitDataUser;
}

// Telegram native BackButton

/**
 * Whether an in-page back arrow should be drawn. Inside the Telegram mini app the native Back button (see
 * useTelegramBackButton) is the one back control, so pages draw none; in a normal browser there is no native button,
 * so pages keep their arrow. Starts hidden (server and first client render agree) and resolves after mount.
 */
export function useShowWebBack(): boolean {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const check = () => setShow(!isTelegramMiniApp());
    check();
    const t = window.setTimeout(check, 400); // Telegram's script may finish loading just after mount
    return () => window.clearTimeout(t);
  }, []);
  return show;
}

/** Pages with no "up": the button is hidden there. Everything else shows it. */
const ROOT_PATHS = new Set(["/", "/marketplace", "/login"]);

function backFallbackFor(path: string): string {
  if (path.startsWith("/order/")) return "/orders";
  if (path.startsWith("/notifications")) return "/profile";
  return "/marketplace"; // store / product / orders / checkout / anything else
}

// ── Controller ────────────────────────────────────────────────────────────────────────────────────────────────────────
// Module-level (not tied to a React effect) so nothing in the React tree can leave the button unbound or out of sync:
// ONE stable handler is (re)attached to Telegram's BackButton on every sync, and the visibility is re-asserted from the
// live router + back-stack state on every route change, layer change, Telegram event and once per second.

type BackBtn = NonNullable<TelegramWebApp["BackButton"]>;
let backRouter: ReturnType<typeof useRouter> | null = null;
let lastPressAt = 0;

/** `?backdebug=1` (remembered for the session) prints what every Back press did, on screen. */
function backDebug(msg: string) {
  try {
    if (new URLSearchParams(window.location.search).get("backdebug") === "1") sessionStorage.setItem("backdebug", "1");
    if (sessionStorage.getItem("backdebug") !== "1") return;
    let el = document.getElementById("back-debug");
    if (!el) {
      el = document.createElement("div");
      el.id = "back-debug";
      el.style.cssText =
        "position:fixed;left:8px;right:8px;bottom:8px;z-index:99999;pointer-events:none;font:11px/1.4 monospace;color:#fff;background:rgba(0,0,0,.75);padding:6px 8px;border-radius:8px;white-space:pre-wrap";
      document.body.appendChild(el);
    }
    el.textContent = (msg + "\n" + (el.textContent ?? "")).split("\n").slice(0, 4).join("\n");
  } catch {
    /* debug only */
  }
}

function onBackPressed() {
  const now = Date.now();
  if (now - lastPressAt < 250) return; // the same press can arrive through two registrations
  lastPressAt = now;
  const r = backRouter;
  if (!r) return;
  const path = r.state.location.pathname.replace(/\/+$/, "") || "/";
  try {
    if (isPaymentBlocked()) return backDebug(`back @${path}: payment in flight, ignored`);
    // 1. Topmost dismissible layer (sheet / drawer / modal / menu) closes first, without touching the route.
    if (closeTopBackLayer()) return backDebug(`back @${path}: closed top layer`);
    if (path.startsWith("/studio")) { window.dispatchEvent(new Event("studio:request-back")); return backDebug(`back @${path}: studio step`); }
    if (path.startsWith("/checkout")) { window.dispatchEvent(new Event("checkout:request-back")); return backDebug(`back @${path}: checkout step`); }
    if (ROOT_PATHS.has(path)) return backDebug(`back @${path}: root, nothing to do`);
    backDebug(`back @${path}: -> ${previousPageHref(r) ?? backFallbackFor(path)}`);
    safeBack(r, backFallbackFor(path));
  } catch (e) {
    backDebug(`back @${path}: ERROR ${(e as Error).message}`);
  }
}

/** Attach the handler (idempotent, never double-registered) and make the button's visibility match the app state. */
function syncBackButton(force = false) {
  const tg = getTelegramWebApp();
  const bb: BackBtn | undefined = tg?.BackButton;
  if (!tg || !bb || !backRouter) return;
  bb.offClick(onBackPressed);
  bb.onClick(onBackPressed);
  const path = backRouter.state.location.pathname.replace(/\/+$/, "") || "/";
  if (hasBackLayer() || !ROOT_PATHS.has(path)) {
    // Telegram's script skips a show() it believes is a no-op; after a route change the client may have dropped its
    // state, so hide→show in the same tick forces the visibility to be re-sent.
    if (force) bb.hide();
    bb.show();
  } else bb.hide();
}

/**
 * Mount once (root route). Keeps the native Back button attached and in sync; see the controller above. The tap itself
 * is handled by onBackPressed (priority: payment lock → top layer → studio/checkout step → root → previous page).
 */
export function useTelegramBackButton() {
  const router = useRouter();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const layerOpen = useHasBackLayer();
  backRouter = router;
  trackNavigationTrail(router);

  // Re-sync on every route / layer change.
  useEffect(() => {
    syncBackButton(true);
  }, [pathname, layerOpen]);

  // Telegram's script can load after React mounts, and its state can be reset by the client: keep re-asserting.
  useEffect(() => {
    const events = ["viewportChanged", "safeAreaChanged", "contentSafeAreaChanged", "fullscreenChanged", "activated"];
    const tg = getTelegramWebApp();
    const onSync = () => syncBackButton();
    events.forEach((e) => tg?.onEvent?.(e, onSync));
    const timer = window.setInterval(onSync, 1000);
    const onVisible = onSync;
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    syncBackButton();
    return () => {
      events.forEach((e) => tg?.offEvent?.(e, onSync));
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      const bb = getTelegramWebApp()?.BackButton;
      bb?.offClick(onBackPressed);
      bb?.hide();
    };
  }, []);
}
