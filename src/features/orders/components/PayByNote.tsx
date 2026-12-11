import { useEffect, useState } from "react";

/** True once the unpaid invoice has lapsed (the backend refuses new attempts with 409 from then on). */
export const invoiceLapsed = (inv: { expires_at: string | null; status?: string } | null | undefined) =>
  !!inv && (inv.status === "expired" || (!!inv.expires_at && new Date(inv.expires_at).getTime() <= Date.now()));

/** "Pay by Dec 13, 6:40 PM · 47h 12m left": the unpaid invoice lapses and the order is cancelled automatically. */
export function PayByNote({ expiresAt, status }: { expiresAt?: string | null; status?: string }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), 30_000);
    return () => window.clearInterval(id);
  }, []);
  if (invoiceLapsed({ expires_at: expiresAt ?? null, status })) {
    return <p className="pb-2 text-center text-xs text-destructive">This invoice has expired. The order will be cancelled.</p>;
  }
  const at = expiresAt ? new Date(expiresAt) : null;
  if (!at || Number.isNaN(at.getTime())) return null;
  const ms = at.getTime() - Date.now();
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const left = h >= 1 ? `${h}h ${m}m left` : `${Math.max(m, 1)}m left`;
  const when = at.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  return (
    <p className={`pb-2 text-center text-xs ${h < 6 ? "text-destructive" : "text-muted-foreground"}`}>
      Pay by {when} · {left}
    </p>
  );
}
