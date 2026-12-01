// src/features/market/lib/ambient.ts
//
// Ambient background colour of a product. The creator app captures mockups/thumbnails with a TRANSPARENT background and
// passes the scene background colour along with the product scene data. BACKEND ASSUMPTION (to be added to the API):
//   list rows:   `background_color?: string | null`            (hex, e.g. "#EDE7DA")
//   detail:      `background_color?` | `scene.background_color` | `viewer3d.background` | `mockups[0].background_color`
// Missing/invalid → null (callers fall back to the champagne tint).
const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

export function cleanHex(v: unknown): string | null {
  return typeof v === "string" && HEX.test(v.trim()) ? v.trim() : null;
}

export function ambientOf(p: unknown): string | null {
  const o = p as Record<string, any> | null | undefined; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!o) return null;
  return (
    cleanHex(o.background_color) ??
    cleanHex(o.scene?.background_color) ??
    cleanHex(o.viewer3d?.background) ??
    cleanHex(o.mockups?.[0]?.background_color) ??
    null
  );
}

/** Soft stage gradient for a hex (or champagne when null): tint on top fading into the page background. */
export function stageGradient(hex: string | null): string {
  const tint = hex ?? "var(--color-primary)";
  const amt = hex ? 100 : 16;
  return `linear-gradient(180deg, color-mix(in oklab, ${tint} ${amt}%, var(--color-background)) 0%, color-mix(in oklab, ${tint} ${hex ? 55 : 8}%, var(--color-background)) 55%, var(--color-background) 100%)`;
}
