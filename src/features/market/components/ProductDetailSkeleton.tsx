// Shown the instant a product link is tapped (route pending state) and while its data loads.
import { BrandLoader } from "@/components/ui/loader";

export function ProductDetailSkeleton() {
  return (
    <div className="mx-auto max-w-[1200px] lg:grid lg:grid-cols-[1.2fr_1fr] lg:gap-12 lg:px-10 lg:pt-16" aria-busy="true" aria-label="Loading product">
      <div className="h-[62dvh] animate-pulse bg-muted lg:h-[82dvh] lg:rounded-3xl" />
      <div className="relative z-10 -mt-8 space-y-4 rounded-t-[36px] bg-background px-5 pt-6 lg:mt-0 lg:px-0">
        <div className="h-8 w-2/3 animate-pulse rounded-2xl bg-muted" />
        <div className="h-12 animate-pulse rounded-2xl bg-muted" />
        <div className="h-11 w-1/2 animate-pulse rounded-full bg-muted" />
        <div className="h-20 animate-pulse rounded-3xl bg-muted" />
        <div className="flex justify-center pt-4"><BrandLoader size="md" /></div>
      </div>
    </div>
  );
}
