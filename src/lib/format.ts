// src/lib/format.ts

import type { Currency } from "@/shared/api/types";

/**
 * Renders a server-provided amount with the server-provided symbol and decimal places.
 * Display only — money is never computed client-side.
 */
export interface FormatPriceOptions {
  /** Show whole units only ("$82" instead of "$82.00"); the amount is rounded. */
  hideDecimals?: boolean;
  /** Always show the currency's decimals, even when they are all zeros ("$82.00"). Default: zeros are hidden. */
  showDecimals?: boolean;
}

export const formatPrice = (
  amount: number | string | null | undefined,
  currency?: Currency,
  reverse = false,
  options: FormatPriceOptions = {},
): string => {
  if (reverse) {
    if (amount == null) return "";
    const cleaned = String(amount).replace(/[^\d.-]/g, "");
    const n = parseFloat(cleaned);
    if (Number.isNaN(n)) return "";
    const d = currency?.decimal_places;
    return typeof d === "number" ? n.toFixed(d) : String(n);
  }

  const n = typeof amount === "string" ? parseFloat(amount) : amount;
  if (n == null || Number.isNaN(n)) return "—";
  const sym = currency?.symbol ?? currency?.code ?? "";
  const places = currency?.decimal_places ?? 0;
  // Decimals only appear when they carry value ("$82", "$82.50"), unless the caller asks for them explicitly.
  const whole = Math.abs(n - Math.round(n)) < Math.pow(10, -places) / 2;
  const d = options.hideDecimals ? 0 : options.showDecimals ? places : whole ? 0 : places;
  const formatted = n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  // return sym === "$" ? `${sym}${formatted}` : `${sym} ${formatted}`.trim();
  return sym === "$" ? `${sym}${formatted}` : `${formatted} ${sym}`.trim();
};

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });



export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
