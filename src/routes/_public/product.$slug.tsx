// src/routes/_public/product.$slug.tsx

import { createFileRoute } from "@tanstack/react-router";
import { productQuery } from "@/features/market/queries";
import { apiParamsOf, parseProductSearch } from "@/features/market/lib/productSearch";
import { productHead } from "@/lib/seo";
import { ProductRouteComponent } from "@/features/market/components/ProductRouteComponent";
import { ProductDetailSkeleton } from "@/features/market/components/ProductDetailSkeleton";
import { ProductRouteNotFound, ProductRouteError } from "@/features/market/components/ProductRouteStates";

export const Route = createFileRoute("/_public/product/$slug")({
  validateSearch: parseProductSearch,

  loaderDeps: ({ search }) => apiParamsOf(search),
  loader: ({ context, params, deps }) =>
    context.queryClient.ensureQueryData(productQuery(params.slug, deps)),

  head: ({ loaderData }) => productHead(loaderData),

  // Show the skeleton at once instead of freezing on the old page until the API answers.
  pendingMs: 0,
  pendingMinMs: 250,
  pendingComponent: ProductDetailSkeleton,

  notFoundComponent: ProductRouteNotFound,
  errorComponent: ({ error }) => <ProductRouteError error={error as Error} />,

  component: () => <ProductRouteComponent from="/_public/product/$slug" />,
});