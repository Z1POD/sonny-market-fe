// Tooltip for tags/badges/icon buttons that works with hover (desktop) AND tap / long-press (touch, Telegram).
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface Props {
  label: string;
  children: ReactNode;
  side?: "top" | "bottom";
  className?: string;
}

export function Tip({ label, children, side = "top", className }: Props) {
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const root = useRef<HTMLSpanElement>(null);
  const [shift, setShift] = useState(0);

  const show = () => setOpen(true);
  const hide = () => setOpen(false);
  const flash = () => {
    setOpen(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), 1800);
  };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  // Keep the bubble inside the viewport (edge-aware).
  useEffect(() => {
    if (!open || !root.current) return;
    const bubble = root.current.querySelector<HTMLElement>("[data-tip]");
    if (!bubble) return;
    const r = bubble.getBoundingClientRect();
    const pad = 8;
    const dx = r.left < pad ? pad - r.left : r.right > window.innerWidth - pad ? window.innerWidth - pad - r.right : 0;
    if (dx !== shift) setShift(shift + dx);
  }, [open, shift]);

  return (
    <span
      ref={root}
      className={cn("relative inline-flex", className)}
      onMouseEnter={show}
      onMouseLeave={() => { hide(); setShift(0); }}
      onFocus={show}
      onBlur={hide}
      onTouchStart={flash}
    >
      {children}
      {open && (
        <span
          data-tip
          role="tooltip"
          style={{ transform: `translateX(calc(-50% + ${shift}px))` }}
          className={cn(
            "pointer-events-none absolute left-1/2 z-[100] w-max max-w-[220px] rounded-xl bg-foreground px-3 py-1.5 text-center text-[11px] font-normal normal-case leading-snug tracking-normal text-background shadow-[var(--shadow-silk-lg)] animate-silk-rise",
            side === "top" ? "bottom-full mb-2" : "top-full mt-2",
          )}
        >
          {label}
        </span>
      )}
    </span>
  );
}
