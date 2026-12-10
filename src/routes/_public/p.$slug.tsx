// src/routes/_public/p.$slug.tsx

import { createFileRoute } from "@tanstack/react-router";
import { productQuery } from "@/features/market/queries";
import { parseProductSearch } from "@/features/market/lib/productSearch";
import { warmProductModel, warmViewerCode } from "@/features/market/lib/warm3d";
import { productHead } from "@/lib/seo";
import { ProductRouteComponent } from "@/features/market/components/ProductRouteComponent";
import { ProductDetailSkeleton } from "@/features/market/components/ProductDetailSkeleton";
import { ProductRouteNotFound, ProductRouteError } from "@/features/market/components/ProductRouteStates";

export const Route = createFileRoute("/_public/p/$slug")({
  validateSearch: parseProductSearch,


  loaderDeps: ({ search }) => search,
  loader: async ({ context, params, deps }) => {
    warmViewerCode(); // fetch the 3D code in parallel with the data
    const product = await context.queryClient.ensureQueryData(productQuery(params.slug, deps));
    warmProductModel(product); // local cache first, network only when the model isn't stored
    return product;
  },

  head: ({ loaderData }) => productHead(loaderData),

  // Show the skeleton at once instead of freezing on the old page until the API answers.
  pendingMs: 0,
  pendingMinMs: 250,
  pendingComponent: ProductDetailSkeleton,

  notFoundComponent: ProductRouteNotFound,
  errorComponent: ({ error }) => <ProductRouteError error={error as Error} />,

  component: () => <ProductRouteComponent from="/_public/p/$slug" />,
});