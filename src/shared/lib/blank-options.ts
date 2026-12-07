// src/shared/lib/blank-options.ts
//
// Colours and sizes shown on blank-product cards. Every list row carries `available_colors` / `available_sizes`;
// they are normalised here (older shapes are still accepted). No extra request is made for them.

export interface BlankColor { name: string; hex: string }
export interface BlankOptions { colors: BlankColor[]; sizes: string[] }

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : "");

export function normalizeColors(v: unknown): BlankColor[] {
  if (!Array.isArray(v)) return [];
  const out: BlankColor[] = [];
  for (const c of v) {
    if (typeof c === "string") {
      if (c.trim()) out.push({ name: c.trim(), hex: /^#|^rgb|^hsl/i.test(c.trim()) ? c.trim() : "#9ca3af" });
    } else if (c && typeof c === "object") {
      const o = c as Record<string, unknown>;
      const hex = str(o.hex) || str(o.hex_code) || str(o.hex_color) || str(o.color) || str(o.code) || str(o.value);
      const name = str(o.name) || str(o.label) || str(o.color_name) || hex;
      if (hex || name) out.push({ name, hex: hex || "#9ca3af" });
    }
  }
  const seen = new Set<string>();
  return out.filter((c) => (seen.has(c.hex + c.name) ? false : (seen.add(c.hex + c.name), true)));
}

export function normalizeSizes(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const out = v
    .map((s) => (typeof s === "string" ? s : s && typeof s === "object" ? str((s as Record<string, unknown>).label) || str((s as Record<string, unknown>).name) || str((s as Record<string, unknown>).size) || str((s as Record<string, unknown>).code) : ""))
    .map((s) => s.trim())
    .filter(Boolean);
  return [...new Set(out)];
}

/** Pulls whatever colour / size data a list row carries. */
export function pickBlankOptions(row: object): BlankOptions {
  const r = row as Record<string, unknown>;
  return {
    colors: normalizeColors(r.colors ?? r.available_colors ?? r.color_options ?? r.colours),
    sizes: normalizeSizes(r.sizes ?? r.available_sizes ?? r.size_options),
  };
}
