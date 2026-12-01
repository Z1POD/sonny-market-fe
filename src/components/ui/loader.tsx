import { cn } from "@/lib/utils";

interface BrandLoaderProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const dotSize = {
  sm: "h-1.5 w-1.5",
  md: "h-2 w-2",
  lg: "h-2.5 w-2.5",
};
const gapSize = { sm: "gap-1.5", md: "gap-2", lg: "gap-2.5" };

/** Three soft champagne dots pulsing in sequence. */
export function BrandLoader({ size = "md", className }: BrandLoaderProps) {
  return (
    <div role="status" aria-label="Loading" className={cn("flex items-center", gapSize[size], className)}>
      {[0, 150, 300].map((delay, i) => (
        <span
          key={i}
          className={cn(dotSize[size], "animate-brand-loader rounded-full bg-primary", i === 1 && "opacity-70", i === 2 && "opacity-40")}
          style={{ animationDelay: `${delay}ms`, animationDuration: "1.1s" }}
        />
      ))}
    </div>
  );
}
