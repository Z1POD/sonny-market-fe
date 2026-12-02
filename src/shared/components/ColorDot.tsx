// A colour swatch that stays visible on ANY background: black on the dark theme and white on the light theme both get a
// hairline of the opposite tone (foreground mixed in), so they never vanish into the page.
import { cn } from "@/lib/utils";

interface Props {
  hex: string;
  /** px */
  size?: number;
  title?: string;
  className?: string;
  /** Extra ring when this swatch is the selected one. */
  selected?: boolean;
}

export function ColorDot({ hex, size = 16, title, className, selected }: Props) {
  return (
    <span
      title={title}
      aria-label={title}
      className={cn("inline-block shrink-0 rounded-full", selected && "ring-2 ring-foreground ring-offset-2 ring-offset-background", className)}
      style={{
        width: size,
        height: size,
        backgroundColor: hex,
        boxShadow: "inset 0 0 0 1px color-mix(in oklab, var(--color-foreground) 28%, transparent)",
      }}
    />
  );
}
