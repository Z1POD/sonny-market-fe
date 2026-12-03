/** "Small" → S, "Extra Large" → XL, "2XL" → XXL … keeps already-short codes. */
export function shortSize(label: string): string {
  const t = label.trim().toUpperCase().replace(/[\s_-]+/g, " ");
  const map: Record<string, string> = {
    "EXTRA EXTRA SMALL": "XXS", "XX SMALL": "XXS", "EXTRA SMALL": "XS", "X SMALL": "XS", SMALL: "S", MEDIUM: "M", LARGE: "L",
    "EXTRA LARGE": "XL", "X LARGE": "XL", "EXTRA EXTRA LARGE": "XXL", "XX LARGE": "XXL", "2XL": "XXL", "3XL": "XXXL", "2X": "XXL", "3X": "XXXL",
    "ONE SIZE": "OS", "ONESIZE": "OS",
  };
  return map[t] ?? (t.length <= 4 ? t : t.slice(0, 3));
}
