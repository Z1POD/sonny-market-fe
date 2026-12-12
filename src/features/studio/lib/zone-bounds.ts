import type { LayerTransform, PrintZone } from "../types";

/** Default production safe margin inside a print area; a zone's own `safe_margin_mm` overrides it. */
export const DEFAULT_SAFE_MARGIN_MM = 3;

/** Natural aspect (w/h) of each layer's artwork, reported once its texture has loaded. */
const aspects = new Map<string, number>();
export const setLayerAspect = (id: string, aspect: number) => { aspects.set(id, aspect); };
export const getLayerAspect = (id: string) => aspects.get(id);

/** Safe margin in model units on each axis (model units per cm come from size ÷ print_area_cm). */
export function safeMargin(zone: PrintZone): [number, number] {
  const mm = zone.safeMarginMm ?? DEFAULT_SAFE_MARGIN_MM;
  const [wCm, hCm] = zone.printAreaCm;
  if (!(wCm > 0) || !(hCm > 0)) return [0, 0];
  return [(mm / 10) * (zone.size[0] / wCm), (mm / 10) * (zone.size[1] / hCm)];
}

/**
 * Keeps a layer inside its decal zone's safe area: shrinks it when it is too big (rotation included), then pulls the
 * centre back so no edge crosses the margin. Wrap zones have no bounds; unknown artwork aspect is treated as square.
 */
export function clampToZone(zone: PrintZone | undefined, t: LayerTransform, aspect = 1): LayerTransform {
  if (!zone || zone.kind !== "decal" || !(zone.size[0] > 0) || !(zone.size[1] > 0)) return t;
  const [mx, my] = safeMargin(zone);
  const halfW = Math.max(zone.size[0] / 2 - mx, 1e-6);
  const halfH = Math.max(zone.size[1] / 2 - my, 1e-6);
  const a = (t.rotation * Math.PI) / 180;
  const cos = Math.abs(Math.cos(a)), sin = Math.abs(Math.sin(a));
  const extent = (scale: number) => {
    const h = scale * zone.size[1], w = h * aspect;
    return { W: w * cos + h * sin, H: w * sin + h * cos };
  };
  let { W, H } = extent(t.scale);
  const fit = Math.min(1, (2 * halfW) / W, (2 * halfH) / H);
  const scale = +(t.scale * fit).toFixed(4);
  ({ W, H } = extent(scale));
  const limX = Math.max(0, (halfW - W / 2) / (zone.size[0] / 2));
  const limY = Math.max(0, (halfH - H / 2) / (zone.size[1] / 2));
  return { ...t, scale, x: Math.max(-limX, Math.min(limX, t.x)), y: Math.max(-limY, Math.min(limY, t.y)) };
}
