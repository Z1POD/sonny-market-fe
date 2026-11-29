// src/shared/lib/blank-options.ts
//
// Colours and sizes shown on blank-product cards. The list endpoint may send them under several shapes (or not at
// all), so they are normalised here; when the row carries none, the studio config of that blank is read once
// (cached) to fill them in.

import { useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api/client";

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

interface ConfigLike {
  colors?: { name?: string; hex?: string; in_stock?: boolean }[];
  variants?: { options?: { id?: string; label?: string; values?: string[] }[] };
}

async function fetchFromStudio(slug: string): Promise<BlankOptions> {
  const cfg = await api.get<ConfigLike>(`/studio/products/${encodeURIComponent(slug)}/config/`);
  const sizeOpt = cfg.variants?.options?.find((o) => /size/i.test(`${o.id ?? ""} ${o.label ?? ""}`));
  return {
    colors: normalizeColors((cfg.colors ?? []).filter((c) => c.in_stock !== false)),
    sizes: normalizeSizes(sizeOpt?.values ?? []),
  };
}

/** The row's own data when present, else the studio config of the blank (signed-in users; fails quietly). */
export function useBlankOptions(slug: string, initial: BlankOptions): BlankOptions {
  const missing = initial.colors.length === 0 || initial.sizes.length === 0;
  const q = useQuery({
    queryKey: ["blank-options", slug],
    queryFn: () => fetchFromStudio(slug),
    enabled: missing && !!slug,
    staleTime: 10 * 60_000,
    retry: false,
  });
  return {
    colors: initial.colors.length ? initial.colors : q.data?.colors ?? [],
    sizes: initial.sizes.length ? initial.sizes : q.data?.sizes ?? [],
  };
}
