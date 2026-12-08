// Dates and payment facts for one order: when it was placed / paid, which bank it was paid through,
// the account paid from, the reference and the amount. Fields the server doesn't send are skipped.

"use client";
import { useQuery } from "@tanstack/react-query";
import { paymentApi } from "@/features/payment/api";
import type { OrderDetail } from "../api";

const when = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : null;

export function OrderPaymentDetails({ order, symbol }: { order: OrderDetail; symbol: string }) {
  const { data } = useQuery({
    queryKey: ["payment-attempts", order.id],
    queryFn: () => paymentApi.attempts(order.id),
    staleTime: 60_000,
    enabled: order.payment_status !== "unpaid",
  });
  const attempt = [...(data ?? [])].reverse().find((a) => a.status === "verified") ?? [...(data ?? [])].reverse().find((a) => a.status === "pending_review");

  const dates: [string, string | null][] = [
    ["Order placed", when(order.created_at)],
    ["Payment confirmed", when(attempt?.verifiedAt ?? order.paid_at)],
    ["Last updated", order.updated_at && order.updated_at !== order.created_at ? when(order.updated_at) : null],
  ];
  const pay: [string, string | null][] = attempt
    ? [
        ["Status", attempt.status === "verified" ? "Paid" : "Being reviewed"],
        ["Paid through", attempt.methodName || null],
        ["Paid from", attempt.payerAccount || null],
        ["Paid to", attempt.paidTo || null],
        ["Reference", attempt.receiptIdentifier || (attempt.hasReceipt ? "Receipt image" : null)],
        ["Amount", `${symbol}${attempt.amount}`],
      ]
    : [];

  const group = (title: string, rows: [string, string | null][]) => {
    const shown = rows.filter(([, v]) => v);
    if (!shown.length) return null;
    return (
      <div>
        <p className="silk-eyebrow mb-1">{title}</p>
        <dl>
          {shown.map(([k, v]) => (
            <div key={k} className="flex gap-6 py-2 text-sm">
              <dt className="w-[38%] shrink-0 text-muted-foreground">{k}</dt>
              <dd className="min-w-0 break-words tabular">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    );
  };

  return <div className="space-y-5 pb-6">{group("Dates", dates)}{group("Payment", pay)}</div>;
}
