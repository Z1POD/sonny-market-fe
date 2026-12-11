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
  // Mobile WebViews build the "open / copy link" menu from the anchor's href while a finger is held down. Take the href
  // off for the duration of the touch and put it back before the click fires, so taps still navigate normally.
  const stripped = new Set<HTMLAnchorElement>();
  const restore = () => {
    stripped.forEach((a) => {
      const h = a.getAttribute("data-href");
      if (h !== null) a.setAttribute("href", h);
      a.removeAttribute("data-href");
    });
    stripped.clear();
  };
  const onTouchStart = (e: TouchEvent) => {
    restore();
    for (let el = e.target as Element | null; el; el = el.parentElement) {
      if (el instanceof HTMLAnchorElement && el.hasAttribute("href")) {
        el.setAttribute("data-href", el.getAttribute("href") ?? "");
        el.removeAttribute("href");
        stripped.add(el);
      }
    }
  };
  const opts = { capture: true } as const;
  const passive = { capture: true, passive: true } as const;
  document.addEventListener("touchstart", onTouchStart, passive);
  document.addEventListener("touchend", restore, passive);
  document.addEventListener("touchcancel", restore, passive);
  document.addEventListener("contextmenu", onContext, opts);
  document.addEventListener("selectstart", onSelect, opts);
  document.addEventListener("dragstart", onDrag, opts);
  return () => {
    restore();
    document.removeEventListener("touchstart", onTouchStart, passive);
    document.removeEventListener("touchend", restore, passive);
    document.removeEventListener("touchcancel", restore, passive);
    document.removeEventListener("contextmenu", onContext, opts);
    document.removeEventListener("selectstart", onSelect, opts);
    document.removeEventListener("dragstart", onDrag, opts);
  };
}
