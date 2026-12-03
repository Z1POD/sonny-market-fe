import type { AnyRouter } from "@tanstack/react-router";

/**
 * In-app BACK navigation (used by Telegram's native Back button AND every in-page back arrow).
 *
 * Why not history.back()/go(-n)? Pages push state for internal changes (variant, tab, checkout step, #hash) and some links
 * replace entries, so browser-history arithmetic is unreliable inside Telegram's WebViews ("Back does nothing").
 * Instead we keep our OWN stack of visited pages (one item per distinct pathname) and Back simply navigates to the page
 * below the current one - or to the logical-parent fallback when there is none. It never depends on history indexes.
 */

const norm = (p: string) => p.replace(/\/+$/, "") || "/";

/** Never a back target: boot redirects and the (transient, draft-clearing) checkout page. */
const SKIP_PREFIXES = ["/checkout", "/login"];
const skipTarget = (p: string) => p === "/" || SKIP_PREFIXES.some((x) => p === x || p.startsWith(x + "/"));

interface Entry { path: string; href: string }

let stack: Entry[] = [];
let tracked: AnyRouter | null = null;
let unsub: (() => void) | undefined;
let internal = false; // set while Back itself navigates, so the stack is not double-updated
let lastBackAt = 0;

const here = (router: AnyRouter): Entry => {
  const l = router.history.location;
  return { path: norm(l.pathname), href: l.href };
};

function onHistory(router: AnyRouter, type: string) {
  if (internal) return;
  const cur = here(router);
  const top = stack[stack.length - 1];
  if (type === "PUSH") {
    if (!top || top.path !== cur.path) stack.push(cur);
    else stack[stack.length - 1] = cur; // same page, only search/hash changed
  } else if (type === "REPLACE") {
    if (!top) stack.push(cur);
    else if (top.path === cur.path || stack.length === 1) stack[stack.length - 1] = cur;
    else {
      // replaced with a different page: it takes the place of the current one (e.g. redirects)
      stack[stack.length - 1] = cur;
    }
  } else {
    // BACK / FORWARD / GO (browser buttons, swipe): resync to the closest matching entry, else start over
    const i = stack.map((e) => e.path).lastIndexOf(cur.path);
    if (i >= 0) { stack = stack.slice(0, i + 1); stack[i] = cur; }
    else stack = [cur];
  }
  if (stack.length > 50) stack = stack.slice(-50);
}

/** Start recording (idempotent). Call once from the root. */
export function trackNavigationTrail(router: AnyRouter) {
  if (tracked === router) return;
  unsub?.();
  tracked = router;
  stack = [here(router)];
  unsub = router.history.subscribe(({ action }: { action?: { type?: string } }) => onHistory(router, action?.type ?? "PUSH"));
}

/** The page Back would land on (null = none known, the fallback is used). */
export function previousPageHref(router: AnyRouter): string | null {
  const cur = here(router);
  for (let i = stack.length - 1; i >= 0; i--) {
    const e = stack[i]!;
    if (e.path !== cur.path && !skipTarget(e.path)) return e.href;
  }
  return null;
}

/**
 * Go back one page. Calls arriving within 300ms of the previous one are ignored (double taps).
 * `fallback` is the logical parent, used when the stack has no earlier page.
 */
export function safeBack(router: AnyRouter, fallback: string) {
  const now = Date.now();
  if (now - lastBackAt < 300) return;
  lastBackAt = now;

  const cur = here(router);
  let target = previousPageHref(router);
  if (!target) {
    if (norm(fallback) === cur.path) return;
    target = fallback;
  }
  // drop everything above the target from our stack, then navigate there (replace: no history growth, no loops)
  const targetPath = norm(target.split(/[?#]/)[0] || "/");
  const i = stack.map((e) => e.path).lastIndexOf(targetPath);
  stack = i >= 0 ? stack.slice(0, i + 1) : [{ path: targetPath, href: target }];
  internal = true;
  void router
    .navigate({ href: target, replace: true })
    .catch(() => router.navigate({ to: fallback, replace: true }))
    .finally(() => { internal = false; });
}
