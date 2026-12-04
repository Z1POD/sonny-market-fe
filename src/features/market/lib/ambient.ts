// src/features/market/lib/ambient.ts
//
// Per-product scene background. The creator app sends the scene background with the product as either a hex colour
// ("#EDE7DA") OR a CSS gradient string ("linear-gradient(...)" / "radial-gradient(...)").
// Fields probed (first valid wins): background_color | scene.background_color | viewer3d.background | mockups[0].background_color.
// Anything else (url(), expression(), semicolons, other functions) is rejected → null → neutral muted fallback.
import { useSyncExternalStore } from "react";

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const GRADIENT = /^(?:repeating-)?(?:linear|radial)-gradient\(/i;
const COLOR_FN = /^(?:rgba?|hsla?)\([0-9.,%\s/-]+\)$/i;
const FORBIDDEN = /url\s*\(|expression\s*\(|image-set|var\s*\(|@|[;{}\\<>]|\/\*|javascript:/i;

export function cleanHex(v: unknown): string | null {
  return typeof v === "string" && HEX.test(v.trim()) ? v.trim() : null;
}

/** Validated CSS background: hex or linear/radial gradient. null when invalid/unsafe. */
export function cleanBackground(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (!s || s.length > 500) return null;
  const hex = cleanHex(s);
  if (hex) return hex;
  if (COLOR_FN.test(s)) return s;
  if (!GRADIENT.test(s) || !s.endsWith(")") || FORBIDDEN.test(s)) return null;
  // balanced parentheses, and only characters that can appear in a gradient
  let depth = 0;
  for (const ch of s) {
    if (ch === "(") depth++;
    else if (ch === ")" && --depth < 0) return null;
  }
  if (depth !== 0) return null;
  if (!/^[a-z0-9#%.,()\s/+-]+$/i.test(s)) return null;
  return s;
}
const FALLBACK_AMBIENT_COLORS = [
  "#0B3B2E", // Deep Emerald
  "#5C1628", // Rich Maroon
  "#163A5F", // Midnight Navy
  "#4A2E1B", // Warm Espresso
  "#0B3B2E", // Deep Emerald
  "#5C1628", // Rich Maroon
  "#163A5F", // Midnight Navy
  "#2D3A2E", // Moss Slate
  "#FFFFFF",     // Crisp White
  "transparent", // Transparent
] as const;

function pickAmbientFallback(seed: unknown): string {
  const key = String(seed ?? "");
  if (!key) {
    return FALLBACK_AMBIENT_COLORS[Math.floor(Math.random() * FALLBACK_AMBIENT_COLORS.length)]!;
  }
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_AMBIENT_COLORS[hash % FALLBACK_AMBIENT_COLORS.length]!;
}

export function ambientOf(p: unknown): string | null {
  const o = p as Record<string, any> | null | undefined; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!o) return null;

  const detected =
    cleanBackground(o.background_color) ??
    cleanBackground(o.scene?.background_color) ??
    cleanBackground(o.viewer3d?.background) ??
    cleanBackground(o.mockups?.[0]?.background_color);

  if (detected) return detected;

  return cleanBackground(pickAmbientFallback(o.id ?? o.slug ?? o.title)) ?? null;
}

const NEUTRAL = "var(--color-muted)";

/** CSS value to paint as-is on the stage (hero, card tile, detail stage, 3D scene). No fade to the page. */
export function stageBackground(bg: string | null | undefined): string {
  return cleanBackground(bg) ?? NEUTRAL;
}

/** Back-compat: delegates to stageBackground (accepts a hex or gradient, or null for the neutral fallback). */
export function stageGradient(bg: string | null): string {
  return stageBackground(bg);
}

function parseColor(c: string): [number, number, number] | null {
  const s = c.trim();
  if (s.startsWith("#")) {
    let h = s.slice(1);
    if (h.length <= 4) h = h.split("").map((x) => x + x).join("");
    const n = parseInt(h.slice(0, 6), 16);
    return Number.isNaN(n) ? null : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const m = /^rgba?\(\s*([0-9.]+)[,\s]+([0-9.]+)[,\s]+([0-9.]+)/i.exec(s);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  return null;
}

/** Readable foreground tone for content over this background: 'dark' bg → white content, 'light' bg → ink content. */
export function onColor(bg: string | null | undefined): "light" | "dark" {
  const v = cleanBackground(bg);
  if (!v) return "light"; // neutral muted is light in the light theme; callers may override with theme tokens
  let first: string | null = null;
  if (v.startsWith("#") || COLOR_FN.test(v)) first = v;
  else {
    const m = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/i.exec(v);
    first = m ? m[0] : null;
  }
  const rgb = first ? parseColor(first) : null;
  if (!rgb) return "light";
  const lin = (x: number) => {
    const c = x / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const L = 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
  return L < 0.4 ? "dark" : "light";
}

// Tiny shared store so the (separately mounted) Header can follow the hero tone on the marketplace home.
let heroTone: "light" | "dark" | null = null;
const subs = new Set<() => void>();
export function setHeroTone(t: "light" | "dark" | null) {
  if (t === heroTone) return;
  heroTone = t;
  subs.forEach((f) => f());
}
export function useHeroTone(): "light" | "dark" | null {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => heroTone,
    () => null,
  );
}
