/**
 * src/lib/seo.ts
 *
 * SEO meta tag generators for dynamic pages.
 * Used by route head() functions to generate OG/Twitter/meta tags from loader data.
 */

import type { ProductDetail } from "@/features/market/api";

// Product Detail Page SEO

interface ProductHeadMeta {
  title: string;
  description: string;
  image?: string;
  price?: string;
  currency?: string;
  slug?: string;
}

export function productHead(loaderData: unknown) {
  const p = loaderData as ProductDetail | undefined;

  const title = p?.title ? `${p.title} — M I M O` : "Product — M I M O";
  const description = p?.description ?? "Configure this piece in 3D. Quietly luxurious.";
  const image = p?.thumbnail_url;
  const price = p?.pricing?.retail_price;
  const currencySym =
    typeof p?.pricing?.currency === "object"
      ? p?.pricing?.currency?.symbol
      : "$";

  const meta: Array<
    | { title: string }
    | { name: string; content: string }
    | { property: string; content: string }
  > = [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: "product" },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
  ];

  if (image) {
    meta.push({ property: "og:image", content: image });
    meta.push({ name: "twitter:image", content: image });
  }

  if (price) {
    meta.push({ property: "product:price:amount", content: price });
    meta.push({ property: "product:price:currency", content: currencySym ?? "USD" });
  }

  return { meta };
}

/** <head> for a creator storefront (/store/$storeId). */
export function storeHead(
  loaderData: { store: { name: string; logo_url?: string; banner_url?: string } | null; count: number } | undefined,
  storeId: string,
) {
  const store = loaderData?.store;
  const title = store ? `${store.name} — Creator store · M I M O` : "Creator store — M I M O";
  const description = store
    ? `Shop ${loaderData?.count ? loaderData.count + " " : ""}original pieces from ${store.name} on M I M O.`
    : "Shop original pieces from this creator on M I M O.";
  const image = store?.banner_url || store?.logo_url;
  const meta: Array<{ title: string } | { name: string; content: string } | { property: string; content: string }> = [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: "profile" },
    { property: "og:url", content: `/store/${storeId}` },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
  ];
  if (image) {
    meta.push({ property: "og:image", content: image }, { name: "twitter:image", content: image });
  }
  return { meta, links: [{ rel: "canonical", href: `/store/${storeId}` }] };
}
