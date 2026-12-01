// src/shared/components/RouteProgressBar.tsx

"use client";
import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";

const SHOW_DELAY_MS = 120;

export function RouteProgressBar() {
  const isPending = useRouterState({ select: (s) => s.status === "pending" });
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (isPending) {
      const t = setTimeout(() => setVisible(true), SHOW_DELAY_MS);
      return () => clearTimeout(t);
    }
    setVisible(false);
  }, [isPending]);

  if (!visible) return null;

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-[999] h-px overflow-hidden bg-primary/10"
    >
      <div className="route-progress-bar h-full w-1/3 bg-gradient-to-r from-transparent via-primary to-transparent" />
      <style>{`
        @keyframes route-progress-slide {
          0%   { transform: translateX(-100%); }
          100% { transform: translateX(300%); }
        }
        .route-progress-bar {
          animation: route-progress-slide 1.1s var(--ease-silk) infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .route-progress-bar { animation: none; width: 100%; opacity: .6; }
        }
      `}</style>
    </div>
  );
}
