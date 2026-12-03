// Mount this INSIDE the content of a Radix/vaul layer: it exists only while the layer is open, registers it on the
// back-stack, and closes it via the same path as the Escape key.
import { useEffect } from "react";
import { pressEscape, pushBackLayer } from "@/shared/lib/back-stack";

export function BackLayer() {
  useEffect(() => pushBackLayer(pressEscape), []);
  return null;
}
