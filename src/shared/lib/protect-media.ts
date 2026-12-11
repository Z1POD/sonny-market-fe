// Stops the long-press / right-click "open or save image" menu and image dragging, wherever an image is under the
// finger: <img>, <canvas>, <video>, <picture>, or an element painted with a CSS background-image, even when a
// transparent overlay sits on top of it. This hides the raw media address from casual users only; the URL is still
// in the page for anyone with developer tools, and a screenshot can't be prevented.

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

function overMedia(e: MouseEvent): boolean {
  const t = e.target as Element | null;
  if (t && (isMedia(t) || t.closest?.("img,canvas,video,picture"))) return true;
  if (typeof document.elementsFromPoint === "function" && (e.clientX || e.clientY)) {
    return document.elementsFromPoint(e.clientX, e.clientY).some(isMedia);
  }
  return false;
}

/**
 * Installs the guards once; returns a cleanup. Text inputs keep their normal menu.
 * Inside the Telegram mini app the whole page is locked (right-click / long-press menu and text selection, except in
 * inputs); in a normal browser only images are protected.
 */
export function protectMedia(miniApp = false): () => void {
  if (miniApp) document.documentElement.classList.add("miniapp");
  const onContext = (e: MouseEvent) => {
    const t = e.target as Element | null;
    if (t?.closest?.("input,textarea,[contenteditable='true']")) return;
    if (miniApp || overMedia(e)) e.preventDefault();
  };
  const onDrag = (e: DragEvent) => {
    const t = e.target as Element | null;
    if (t && isMedia(t)) e.preventDefault();
  };
  document.addEventListener("contextmenu", onContext, { capture: true });
  document.addEventListener("dragstart", onDrag, { capture: true });
  return () => {
    document.removeEventListener("contextmenu", onContext, { capture: true });
    document.removeEventListener("dragstart", onDrag, { capture: true });
    document.documentElement.classList.remove("miniapp");
  };
}
