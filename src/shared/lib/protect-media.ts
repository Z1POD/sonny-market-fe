// Page-wide guard against the long-press / right-click menu (see protectMedia below).

const MEDIA = new Set(["IMG", "CANVAS", "VIDEO", "PICTURE", "SVG", "IMAGE"]);

function isMedia(el: Element): boolean {
  if (MEDIA.has(el.tagName.toUpperCase())) return true;
  try {
    const bg = getComputedStyle(el).backgroundImage;
    return !!bg && bg !== "none" && /url\(/i.test(bg);
  } catch {
    return false;
  }
}

/**
 * Touch screens only. Mobile WebViews build the "open / copy link" menu from an anchor's href, so the href is moved to
 * data-href and the click is carried out by hand (router links navigate through their own click handler and don't
 * need it). Desktop keeps real hrefs; right-click is already blocked there.
 */
function lockLinks(): () => void {
  if (typeof window === "undefined" || !window.matchMedia?.("(pointer: coarse)").matches) return () => {};
  const strip = (a: HTMLAnchorElement) => {
    const h = a.getAttribute("href");
    if (h === null) return;
    a.setAttribute("data-href", h);
    a.removeAttribute("href");
  };
  const sweep = (root: ParentNode) => root.querySelectorAll<HTMLAnchorElement>("a[href]").forEach(strip);
  sweep(document);
  const mo = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === "attributes" && r.target instanceof HTMLAnchorElement) strip(r.target);
      r.addedNodes.forEach((n) => {
        if (n instanceof HTMLAnchorElement) strip(n);
        if (n instanceof Element) sweep(n);
      });
    }
  });
  mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["href"] });

  // Runs after React's handlers: anything a router link already handled is left alone.
  const onClick = (e: MouseEvent) => {
    if (e.defaultPrevented) return;
    const a = (e.target as Element | null)?.closest?.("a[data-href]") as HTMLAnchorElement | null;
    if (!a) return;
    const href = a.getAttribute("data-href") ?? "";
    e.preventDefault();
    if (href.startsWith("#")) {
      document.getElementById(decodeURIComponent(href.slice(1)))?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const url = new URL(href, window.location.href);
    if (url.origin === window.location.origin) window.location.assign(url.href);
    else {
      const tg = (window as unknown as { Telegram?: { WebApp?: { openLink?: (u: string) => void } } }).Telegram?.WebApp;
      if (tg?.openLink) tg.openLink(url.href);
      else window.open(url.href, "_blank", "noopener,noreferrer");
    }
  };
  document.addEventListener("click", onClick);
  return () => {
    mo.disconnect();
    document.removeEventListener("click", onClick);
  };
}

const EDITABLE = "input,textarea,[contenteditable='true']";

/**
 * Locks the whole page against the long-press / right-click menu, text selection and dragging, in the Telegram mini
 * app and in ordinary browsers alike. Text inputs keep their normal behaviour. This hides raw media addresses from
 * casual users only; the URLs are still in the page for anyone with developer tools, and screenshots can't be blocked.
 */
export function protectMedia(): () => void {
  const onContext = (e: Event) => {
    if ((e.target as Element | null)?.closest?.(EDITABLE)) return;
    e.preventDefault();
  };
  const onSelect = (e: Event) => {
    if ((e.target as Element | null)?.closest?.(EDITABLE)) return;
    e.preventDefault();
  };
  const onDrag = (e: DragEvent) => {
    const t = e.target as Element | null;
    if (t && (isMedia(t) || t.closest?.("a"))) e.preventDefault();
  };
  const unlinkAnchors = lockLinks();
  const opts = { capture: true } as const;
  document.addEventListener("contextmenu", onContext, opts);
  document.addEventListener("selectstart", onSelect, opts);
  document.addEventListener("dragstart", onDrag, opts);
  return () => {
    unlinkAnchors();
    document.removeEventListener("contextmenu", onContext, opts);
    document.removeEventListener("selectstart", onSelect, opts);
    document.removeEventListener("dragstart", onDrag, opts);
  };
}
