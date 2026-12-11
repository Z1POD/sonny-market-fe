// Shown the instant a product link is tapped (route pending state) and while its data loads.
// When the tap came from a card, the stage already shows that product's photo on its own scene colour.
import { useParams } from "@tanstack/react-router";
import { BrandLoader } from "@/components/ui/loader";
import { getProductPreview } from "../lib/product-preview";

export function ProductDetailSkeleton() {
  const { slug } = useParams({ strict: false }) as { slug?: string };
  const preview = getProductPreview(slug);
  return (
    <div className="mx-auto max-w-[1200px] lg:grid lg:grid-cols-[1.2fr_1fr] lg:gap-12 lg:px-10 lg:pt-16" aria-busy="true" aria-label="Loading product">
      <div
        className={`relative h-[62dvh] max-h-[760px] min-h-[400px] overflow-hidden lg:h-[82dvh] lg:max-h-none lg:rounded-3xl ${preview ? "" : "animate-pulse bg-muted"}`}
        style={preview ? { background: preview.background } : undefined}
      >
        {preview?.image && (
          <img src={preview.image} alt="" draggable={false} className="absolute inset-0 h-full w-full scale-[1.28] object-contain px-2 pb-8 pt-12 lg:scale-[1.15] lg:p-6" />
        )}
      </div>
      <div className="relative z-10 -mt-8 space-y-4 rounded-t-[36px] bg-background px-5 pt-6 lg:mt-0 lg:px-0">
        {preview ? <p className="line-clamp-2 text-xl font-semibold tracking-tight">{preview.title}</p> : <div className="h-8 w-2/3 animate-pulse rounded-2xl bg-muted" />}
        <div className="h-12 animate-pulse rounded-2xl bg-muted" />
        <div className="h-11 w-1/2 animate-pulse rounded-full bg-muted" />
        <div className="h-20 animate-pulse rounded-3xl bg-muted" />
        <div className="flex justify-center pt-4"><BrandLoader size="md" /></div>
      </div>
    </div>
  );
}
