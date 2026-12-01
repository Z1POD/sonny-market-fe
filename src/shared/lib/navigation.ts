import type { AnyRouter } from "@tanstack/react-router";

let pending = false;

/** Entry points that must never be a back target (they redirect forward again -> loops). */
const BOOT_PATHS = new Set(["/", "/login"]);
const norm = (p: string) => p.replace(/\/+$/, "") || "/";

/**
 * History-back that cannot silently fail or double-fire. Telegram's webview sometimes ignores history.back()
 * (replaced / redirected entries, an unresponsive first entry), so after asking for it we watch the router history and,
 * if the location did not really change, navigate to the logical-parent fallback. Calls arriving while a back is in
 * flight are ignored (no double-back skips), and a back that would land on the splash/login entry is redirected
 * to the fallback instead (no splash -> marketplace redirect loop).
 */
export function safeBack(router: AnyRouter, fallback: string) {
  if (pending) return;
  const before = router.history.location.href;
  const beforePath = norm(router.history.location.pathname);
  const goFallback = () => {
    if (norm(fallback) === beforePath) return;
    void router.navigate({ to: fallback, replace: true });
  };

  if (!router.history.canGoBack()) {
    goFallback();
    return;
  }

  pending = true;
  let timer = 0;
  let unsub: (() => void) | undefined;
  const finish = () => {
    window.clearTimeout(timer);
    unsub?.();
    pending = false;
  };
  unsub = router.history.subscribe(() => {
    const now = router.history.location;
    if (now.href === before) return;
    finish();
    if (BOOT_PATHS.has(norm(now.pathname))) void router.navigate({ to: fallback, replace: true });
  });
  timer = window.setTimeout(() => {
    const unchanged = router.history.location.href === before;
    finish();
    if (unchanged) goFallback();
  }, 700);
  router.history.back();
}
