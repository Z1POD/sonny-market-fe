// src/shared/components/StageBand.tsx
//
// The short tinted "stage" band under PageHeader on inner pages: eyebrow + serif display title (+ optional trailing slot / children).
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { stageGradient } from "@/features/market/lib/ambient";

interface Props {
  eyebrow?: ReactNode;
  title?: ReactNode;
  right?: ReactNode;
  children?: ReactNode;
  className?: string;
  /** Max width of the inner column (tailwind class). */
  inner?: string;
}

export function StageBand({ eyebrow, title, right, children, className, inner = "max-w-[1200px]" }: Props) {
  return (
    <section className={cn("shrink-0", className)} style={{ background: stageGradient(null) }}>
      <div className={cn("mx-auto w-full px-5 pb-5 pt-5 md:px-10 md:pt-8", inner)}>
        <div className="flex items-end justify-between gap-4 animate-silk-rise">
          <div className="min-w-0">
            {eyebrow && <p className="silk-eyebrow tabular truncate">{eyebrow}</p>}
            {title && <h1 className="silk-display mt-1 truncate text-[36px] font-normal leading-[1.05] tracking-tight md:text-[48px]">{title}</h1>}
          </div>
          {right && <div className="shrink-0">{right}</div>}
        </div>
        {children}
      </div>
    </section>
  );
}
