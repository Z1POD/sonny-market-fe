// src/features/market/components/LimitedBadge.tsx
//
// Quiet champagne "limited edition" mark: a gem icon, plus the edition size when it is small (< 10) to signal scarcity.
// The long wording lives in the tooltip / accessible label instead of on the tag.

import { Gem } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tip } from "@/components/ui/tip";

interface Props {
  editionSize?: number | null;
  className?: string;
}

export function LimitedBadge({ editionSize, className }: Props) {
  const showCount = editionSize != null && editionSize > 0 && editionSize < 10;
  const text = editionSize != null && editionSize > 0 ? `Limited edition — only ${editionSize} will ever be made` : "Limited edition — a small, one-time run";
  return (
    <Tip label={text}>
    <span
      title={text}
      aria-label={text}
      role="img"
      className={cn(
        "inline-flex h-7 min-w-7 items-center justify-center gap-1 rounded-full bg-foreground/90 px-2.5 text-[11px] font-medium tabular-nums text-background backdrop-blur",
        className,
      )}
    >
      <Gem className="h-3.5 w-3.5 text-gold" strokeWidth={1.5} />
      {showCount && <span>{editionSize}</span>}
    </span>
    </Tip>
  );
}
