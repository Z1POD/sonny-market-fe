// Start the 3D pieces early so they overlap with the page instead of queueing behind it:
//  • the viewer code chunk (three.js) is fetched in parallel with the product data, and
//  • the model file is read from the local cache first and only downloaded when it isn't stored yet.
import { deviceCan3D } from "@/shared/lib/device-capability";
import { prefetchModel } from "@/shared/lib/model-cache";

export const importViewer3D = () => import("../components/ProductViewer3D");

/** Call as soon as a product page is about to open (before its data arrives). */
export function warmViewerCode() {
  if (typeof window === "undefined" || !deviceCan3D()) return;
  void importViewer3D();
}

/** Call once the product data is known. */
export function warmProductModel(product: { viewer3d?: { model: { url: string } } | null } | undefined) {
  if (typeof window === "undefined" || !product?.viewer3d || !deviceCan3D()) return;
  prefetchModel(product.viewer3d.model.url);
}

/** Browse-time warm-up: fetch the 3D code once the catalogue has settled, so a product tap finds it already cached. */
export function warmViewerWhenIdle() {
  if (typeof window === "undefined" || !deviceCan3D()) return;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (conn?.saveData || /(^|-)2g$/.test(conn?.effectiveType ?? "")) return;
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  if (w.requestIdleCallback) w.requestIdleCallback(() => void importViewer3D(), { timeout: 4000 });
  else window.setTimeout(() => void importViewer3D(), 2500);
}
