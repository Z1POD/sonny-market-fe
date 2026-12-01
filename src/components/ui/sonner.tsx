// src/components/ui/sonner.tsx

import { Toaster as Sonner } from "sonner";
import { useTheme } from "@/shared/stores/theme-store";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  // Follow the APP theme (the .dark class), not the OS preference — otherwise light mode gets a dark toast with dark text.
  const mode = useTheme((s) => s.mode);
  return (
    <Sonner
      theme={mode}
      className="toaster group"
      style={{
        "--normal-bg": "var(--popover)",
        "--normal-text": "var(--popover-foreground)",
        "--normal-border": "var(--border)",
        "--success-bg": "var(--popover)", "--success-text": "var(--popover-foreground)", "--success-border": "var(--border)",
        "--error-bg": "var(--popover)", "--error-text": "var(--destructive)", "--error-border": "var(--border)",
        "--warning-bg": "var(--popover)", "--warning-text": "var(--popover-foreground)", "--warning-border": "var(--border)",
        "--info-bg": "var(--popover)", "--info-text": "var(--popover-foreground)", "--info-border": "var(--border)",
      } as React.CSSProperties}
      toastOptions={{
        classNames: {
          toast:
            "group toast !bg-popover !text-popover-foreground !bottom-24 !md:bottom-10 !sm:bottom-8 !rounded-full !border !border-border !px-5 !py-3 !text-sm !font-normal !shadow-[var(--shadow-silk-lg)]",
          description: "group-[.toast]:text-muted-foreground",
          actionButton: "group-[.toast]:!rounded-full group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton: "group-[.toast]:!rounded-full group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
