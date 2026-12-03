import type { AnyRouter } from "@tanstack/react-router";

let pending = false;

/** Entry points that must never be a back target (they redirect forward again -> loops). */
const BOOT_PATHS = new Set(["/", "/login"]);
const norm = (p: string) => p.replace(/\/+$/, "") || "/";

/** Locations that must never be a back target (boot redirects, closed flows). */
const SKIP_PREFIXES = ["/checkout", "/login"];
const skipTarget = (p: string) => p === "/" || SKIP_PREFIXES.some((x) => p === x || p.startsWith(x + "/"));

/**
 * In-app trail: history index -> pathname. Pages push state for internal changes (variant/colour/size in the URL, tabs,
 * checkout steps…), so a plain history.back() often only undoes THAT and the screen looks unchanged ("Back does nothing").
 * With the trail, Back jumps straight to the previous DIFFERENT page (history.go(-n)), skipping those entries.
 */
const trail = new Map<number, string>();
let tracked: AnyRouter | null = null;
let unsubTrail: (() => void) | undefined;
const idxOf = (router: AnyRouter): number => {
  const st = router.history.location.state as { __TSR_index?: number } | undefined;
  return typeof st?.__TSR_index === "number" ? st.__TSR_index : -1;
};
const record = (router: AnyRouter) => {
  const i = idxOf(router);
  if (i >= 0) trail.set(i, norm(router.history.location.pathname));
};
/** Start recording (idempotent). Call once from the root. */
export function trackNavigationTrail(router: AnyRouter) {
  if (tracked === router) return;
  unsubTrail?.();
  tracked = router;
  record(router);
  unsubTrail = router.history.subscribe(() => record(router));
}

/** How many history steps back is the previous different, allowed page (0 = none known). */
function stepsToPreviousPage(router: AnyRouter): number {
  const i = idxOf(router);
  if (i < 0) return 0;
  const here = norm(router.history.location.pathname);
  for (let j = i - 1; j >= 0; j--) {
    const p = trail.get(j);
    if (p === undefined) return 0; // unknown entry (before the app started tracking): use the fallback
    if (p !== here && !skipTarget(p)) return i - j;
  }
  return 0;
}

/**
 * Back that cannot silently fail or double-fire: goes to the previous different page of the in-app trail, otherwise to
 * the logical-parent fallback. Calls arriving while a back is in flight are ignored.
 */
export function safeBack(router: AnyRouter, fallback: string) {
  if (pending) return;
  const before = router.history.location.href;
  const beforePath = norm(router.history.location.pathname);
  const goFallback = () => {
    if (norm(fallback) === beforePath) return;
    void router.navigate({ to: fallback, replace: true });
  };

  const steps = stepsToPreviousPage(router);
  if (steps === 0) {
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
  });
  timer = window.setTimeout(() => {
    const unchanged = router.history.location.href === before;
    finish();
    if (unchanged) goFallback();
  }, 700);
  router.history.go(-steps);
}
