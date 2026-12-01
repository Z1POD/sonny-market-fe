// src/shared/components/InkCta.tsx
//
// The signature dark ink pill CTA with a trailing circular arrow chip (the "Stage" primary action).
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  /** Replace the arrow chip (e.g. a spinner). */
  icon?: ReactNode;
}

export function InkCta({ children, icon, className, type = "button", ...rest }: Props) {
  return (
    <button
      type={type}
      {...rest}
      className={cn(
        "flex h-14 w-full items-center justify-between rounded-full bg-foreground pl-7 pr-2 text-[15px] font-semibold text-background transition-all duration-300 ease-[var(--ease-silk)] hover:bg-foreground/90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20 disabled:pointer-events-none disabled:opacity-40",
        className,
      )}
    >
      <span className="min-w-0 truncate">{children}</span>
      <span className="ml-3 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-background/15">
        {icon ?? <ArrowRight className="h-[18px] w-[18px]" strokeWidth={1.5} />}
      </span>
    </button>
  );
}
