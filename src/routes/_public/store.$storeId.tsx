// src/routes/_public/store.$storeId.tsx — a creator's storefront

import { createFileRoute } from "@tanstack/react-router";
import { productsInfiniteQuery } from "@/features/market/queries";
import { StorePage, storeProductsParams } from "@/features/market/components/StorePage";
import { storeHead } from "@/lib/seo";

export const Route = createFileRoute("/_public/store/$storeId")({
  // Warm the first page and hand its store summary to the head (title / og tags).
  loader: async ({ context, params }) => {
    try {
      const data = await context.queryClient.fetchInfiniteQuery(productsInfiniteQuery(storeProductsParams(params.storeId)));
      return { store: data.pages[0]?.products[0]?.store ?? null, count: data.pages[0]?.total_results ?? 0 };
    } catch {
      return { store: null, count: 0 };
    }
  },
  head: ({ loaderData, params }) => storeHead(loaderData, params.storeId),
  component: StoreRoute,
});

function StoreRoute() {
  const { storeId } = Route.useParams();
  return <StorePage key={storeId} storeId={storeId} />;
}
