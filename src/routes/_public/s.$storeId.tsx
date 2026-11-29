// src/routes/_public/s.$storeId.tsx — short storefront link, same as /store/$storeId

import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_public/s/$storeId")({
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/store/$storeId", params: { storeId: params.storeId }, replace: true });
  },
});
