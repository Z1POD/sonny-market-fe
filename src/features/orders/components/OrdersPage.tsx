/**
 * src/features/orders/components/OrdersPage.tsx
 *
 * Lists all orders for the logged-in user. Filter by status via tabs.
 * Tap a card to open the order page (/order/$orderId).
 */

import { Tip } from "@/components/ui/tip";
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { StageBand } from "@/shared/components/StageBand";
import { ordersInfiniteQuery } from "../queries";
import { ORDER_STATUS_LABEL, type OrderListItem, type OrderStatus } from "../api";

//     Status helpers                                                             

const STATUS_TABS: { label: string; value: string }[] = [
  { label: "All", value: "" },
  { label: "Pending payment", value: "pending_payment" },
  { label: "Paid", value: "paid_verifying" },
  { label: "In production", value: "sent_to_printer" },
  { label: "Delivered", value: "delivered" },
  { label: "Cancelled", value: "cancelled" },
];

function dot(status: OrderStatus): string {
  switch (status) {
    case "completed":
    case "delivered": return "bg-emerald";
    case "cancelled":
    case "expired":
    case "refunded":
    case "payment_failed":
    case "fulfillment_exception":
    case "disputed": return "bg-destructive";
    case "pending_payment": return "bg-primary";
    case "in_production":
    case "sent_to_printer":
    case "in_transit":
    case "handed_over": return "bg-gold animate-pulse";
    default: return "bg-muted-foreground/50";
  }
}

const statusLabel = (status: OrderStatus): string => ORDER_STATUS_LABEL[status] ?? status;

function paymentBadge(paymentStatus: string) {
  if (paymentStatus === "paid") return null;
  if (paymentStatus === "pending_verification")
    return <Tip label="We are checking your payment"><span className="text-[11px] text-foreground">Verifying payment</span></Tip>;
  if (paymentStatus === "pending")
    return <Tip label="Pay to start production"><span className="text-[11px] text-muted-foreground">Awaiting payment</span></Tip>;
  if (paymentStatus === "failed")
    return <Tip label="Payment did not go through"><span className="text-[11px] text-destructive">Payment failed</span></Tip>;
  return null;
}

//     Order card                                                                

function OrderCard({
  order,
  onClick,
  index,
}: {
  order: OrderListItem;
  onClick: () => void;
  index: number;
}) {
  return (
    <button
      onClick={onClick}
      style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
      className="animate-silk-rise group flex min-h-[72px] w-full items-center justify-between gap-4 border-b border-border py-5 text-left transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/30"
    >
      <div className="min-w-0">
        <p className="truncate text-[15px] font-medium tracking-tight tabular">{order.order_number}</p>
        <p className="mt-1 text-xs font-normal text-muted-foreground">
          {new Date(order.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
          {" · "}
          {order.item_count} {order.item_count === 1 ? "item" : "items"}
        </p>
        <p className="mt-2 flex items-center gap-2 text-xs text-foreground">
          <Tip label="Order status"><span className="inline-flex items-center gap-2"><span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot(order.status)}`} aria-hidden />
          {statusLabel(order.status)}</span></Tip>
          {paymentBadge(order.payment_status) && <span className="text-muted-foreground">·</span>}
          {paymentBadge(order.payment_status)}
        </p>
      </div>
      <span className="shrink-0 text-base font-medium tabular tracking-tight">
        <span className="mr-1 text-xs font-normal text-muted-foreground">{order.currency_symbol}</span>
        {order.total}
      </span>
    </button>
  );
}

//     Empty state                                                               

function EmptyOrders({ filtered }: { filtered: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center py-28 text-center animate-silk-rise">
      <p className="silk-display text-[28px] leading-tight">
        {filtered ? "Nothing here" : "No orders yet"}
      </p>
      <p className="mt-2 text-sm font-normal text-muted-foreground">
        {filtered
          ? "Try a different filter or check back later."
          : "Design something, place your order and follow it through production here."}
      </p>
    </div>
  );
}

//     Main component                                                            

export function OrdersPage() {
  const [activeTab, setActiveTab] = useState("");
  // `?order=<id>` (from notifications / profile) opens that order directly.
  const navigate = useNavigate();

  const { data, isLoading, isFetchingNextPage, hasNextPage, fetchNextPage, error } =
    useInfiniteQuery(
      ordersInfiniteQuery({ status: activeTab || undefined }),
    );

  const allOrders = data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <div className="mx-auto flex h-full w-full max-w-[1200px] flex-col">
      <PageHeader backFallback="/marketplace" className="[&>div]:!h-14" />
      <StageBand eyebrow="Your purchases" title="Orders" inner="max-w-[720px]" className="[&>div]:!pb-3 [&>div]:!pt-2 md:[&>div]:!pt-4" />
      <div className="silk-bar sticky top-0 z-10 shrink-0 border-b border-border">
        <div className="mx-auto w-full max-w-[1200px] px-5 py-3 md:px-10">
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.value}
                onClick={() => setActiveTab(tab.value)}
                className={`min-h-[44px] shrink-0 rounded-full px-5 text-[13px] font-normal transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/30 ${
                  activeTab === tab.value
                    ? "bg-foreground text-background"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto px-5 pb-28 pt-4 no-scrollbar md:px-10">
        <div className="mx-auto w-full max-w-[720px]">
        {isLoading ? (
          <div className="space-y-4 pt-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-20 animate-pulse rounded-2xl bg-muted" />
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <AlertCircle strokeWidth={1.5} className="mb-3 h-5 w-5 text-destructive/70" />
            <p className="text-sm font-normal text-muted-foreground">Failed to load orders</p>
          </div>
        ) : allOrders.length === 0 ? (
          <EmptyOrders filtered={!!activeTab} />
        ) : (
          <div className="flex flex-col border-t border-border">
            {allOrders.map((order, i) => (
              <OrderCard
                key={order.id}
                order={order}
                index={i}
                onClick={() => navigate({ to: "/order/$orderId", params: { orderId: order.id } })}
              />
            ))}
          </div>
        )}

        {/* Load more */}
        {hasNextPage && (
          <div className="mt-8 flex justify-center">
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
            >
              {isFetchingNextPage ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Loading...
                </>
              ) : (
                "Load more"
              )}
            </Button>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
