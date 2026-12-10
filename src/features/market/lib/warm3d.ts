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
