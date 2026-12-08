// src/features/orders/components/OrderDetailSheet.tsx

import { ColorDot } from "@/shared/components/ColorDot";
import { Tip } from "@/components/ui/tip";
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  X, Truck, MapPin, CheckCircle2,
  Loader2, AlertCircle, ExternalLink,
  Package,
} from "lucide-react";
import { appToast as toast } from "@/lib/toaster";
import { InkCta } from "@/shared/components/InkCta";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { orderDetailQuery, orderKeys } from "../queries";
import { ordersApi } from "../api";
import type { OrderDetail } from "../api";
import { useConfirm } from "@/shared/components/ConfirmModal";

import { PaymentSheet } from "@/features/payment/components/PaymentSheet";
import { EscrowPanel } from "@/features/escrow/EscrowPanel";
import { ORDER_STATUS_LABEL } from "../api";

//     Status helpers                                                             

const STATUS_LABELS: Record<string, string> = ORDER_STATUS_LABEL;

function statusDot(status: string) {
  switch (status) {
    case "completed":
    case "delivered": return "bg-emerald";
    case "cancelled":
    case "expired":
    case "refunded":
    case "disputed": return "bg-destructive";
    case "pending_payment": return "bg-primary";
    case "confirmed":
    case "sent_for_production":
    case "in_production":
    case "ready_for_delivery":
    case "in_transit": return "bg-gold animate-pulse";
    default: return "bg-muted-foreground/50";
  }
}

//     Timeline step                                                             

function TimelineStep({
  label,
  date,
  done,
  active,
  last,
}: {
  label: string;
  date?: string | null;
  done: boolean;
  active: boolean;
  last?: boolean;
}) {
  return (
    <div className="flex items-start gap-4">
      <div className="flex flex-col items-center self-stretch">
        <Tip label={done ? "Completed" : active ? "In progress" : "Upcoming"}><div
          className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
            done ? "bg-emerald" : active ? "bg-gold animate-pulse" : "bg-border"
          }`}
        /></Tip>
        {!last && <div className={`mt-1 min-h-8 w-px flex-1 ${done ? "bg-emerald/40" : "bg-border"}`} />}
      </div>
      <div className="pb-6">
        <p className={`text-sm ${done || active ? "font-medium text-foreground" : "font-normal text-muted-foreground"}`}>
          {label}
        </p>
        {date && (
          <p className="mt-0.5 text-xs font-normal text-muted-foreground tabular">
            {new Date(date).toLocaleString("en-US", {
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        )}
      </div>
    </div>
  );
}

//     Main sheet                                                                

export function OrderDetailSheet({
  orderId,
  onClose,
}: {
  orderId: string | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [confirm, ConfirmModal] = useConfirm();
  const [section, setSection] = useState<"items" | "shipping" | "timeline">("items");

  // Poll for up to 30s after opening while a just-paid order settles (see orderDetailQuery).
  const openedAt = useMemo(() => Date.now(), [orderId]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data: order, isLoading } = useQuery({
    ...orderDetailQuery(orderId ?? "", openedAt),
    enabled: !!orderId,
  });

  const cancelMutation = useMutation({
    mutationFn: (reason: string) => ordersApi.cancel(orderId!, reason),
    onSuccess: () => {
      toast.success("Order cancelled");
      queryClient.invalidateQueries({ queryKey: orderKeys.all });
    },
    onError: (e: Error) => toast.error(e.message || "Cannot cancel this order"),
  });

  const handleCancel = async () => {
    const ok = await confirm({
      title: "Cancel this order?",
      description: "This cannot be undone. A refund will be processed if payment was already made.",
      confirmLabel: "Cancel Order",
      danger: true,
    });
    if (ok) cancelMutation.mutate("Changed my mind");
  };

  return (
    <>
      <Sheet open={!!orderId} onOpenChange={(open) => !open && onClose()}>
        <SheetContent
          side="bottom"
          className="inset-x-0 bottom-0 top-auto flex h-auto max-h-[92dvh] w-full flex-col gap-0 overflow-hidden rounded-t-[36px] border-t border-border bg-background p-0 [&>button]:hidden sm:max-w-none"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>
              Order {order?.order_number ?? ""}
            </SheetTitle>
            <SheetDescription>
              View order details, payment status, and available actions.
            </SheetDescription>
          </SheetHeader>

          {/* Handle */}
          <div className="flex shrink-0 justify-center pt-3 pb-1">
            <div className="h-1 w-10 rounded-full bg-border" />
          </div>

          {/* Visible title bar */}
          <div className="flex shrink-0 items-center justify-between px-5 pb-4">
            <div>
              <p className="silk-eyebrow">Order</p>
              <p className="mt-1 text-base font-medium tracking-tight tabular">{order?.order_number ?? "—"}</p>
            </div>

            <button
              onClick={onClose}
              aria-label="Close"
              className="flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition-all duration-300 ease-[var(--ease-silk)] hover:bg-muted active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/30"
            >
              <X strokeWidth={1.5} className="h-5 w-5" />
            </button>
          </div>

          {/* Scrollable body */}
          <div className="flex-1 overflow-y-auto px-5 pb-8 no-scrollbar">
            {isLoading || !order ? (
              <div className="space-y-6 pt-2">
                <div className="h-12 animate-pulse rounded-2xl bg-muted" />
                <div className="h-32 animate-pulse rounded-2xl bg-muted" />
              </div>
            ) : (
              <OrderDetailContent
                order={order}
                section={section}
                setSection={setSection}
                onCancel={handleCancel}
                cancelPending={cancelMutation.isPending}
                onPaymentVerified={() => {
                  queryClient.invalidateQueries({ queryKey: orderKeys.all });
                }}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>

      {ConfirmModal}
    </>
  );
}

//     Content                                                                   

function OrderDetailContent({
  order,
  section,
  setSection,
  onCancel,
  cancelPending,
  onPaymentVerified,
}: {
  order: OrderDetail;
  section: "items" | "shipping" | "timeline";
  setSection: (s: "items" | "shipping" | "timeline") => void;
  onCancel: () => void;
  cancelPending: boolean;
  onPaymentVerified: () => void;
}) {
  const sym = order.pricing.currency.symbol + " ";
  const [payOpen, setPayOpen] = useState(false);
  const showEscrow = ["confirmed", "sent_for_production", "in_production", "ready_for_delivery", "in_transit", "delivered", "completed", "disputed", "refunded"].includes(order.status);
  const needsPayment = order.status === "pending_payment" && order.payment_status !== "processing";
  const paymentFailed = order.status === "pending_payment" && order.payment_status === "failed";
  const checkingPayment = order.status === "pending_payment" && order.payment_status === "processing";
  const settling = checkingPayment || order.status === "confirmed";

  // Timeline = the order's state history (one entry per status change).
  const orderSteps = order.history.length
    ? order.history.map((h, i) => ({ key: `${h.status}-${i}`, label: ORDER_STATUS_LABEL[h.status] ?? h.status, date: h.at }))
    : [{ key: "created", label: "Order placed", date: order.created_at }];
  const activeStepIdx = orderSteps.length - 1;

  return (
    <div className="space-y-10">
      {/* Status banner */}
      <div className="flex items-end justify-between">
        <div>
          <p className="silk-eyebrow">Status</p>
          <p className="mt-2 flex items-center gap-2 text-base font-medium tracking-tight">
            <Tip label="Current order status"><span className={`h-2 w-2 rounded-full ${statusDot(order.status)}`} aria-hidden /></Tip>
            {STATUS_LABELS[order.status] ?? order.status}
          </p>
        </div>
        <div className="text-right">
          <p className="silk-eyebrow">Total</p>
          <p className="mt-2 text-base font-medium tabular tracking-tight">
            {sym}{order.pricing.total}
          </p>
        </div>
      </div>

      {/* Payment — same panel as checkout's payment step */}
      {needsPayment && (
        <div className="space-y-3">
          <div className="flex items-start gap-2 rounded-2xl bg-primary/10 px-4 py-3">
            <AlertCircle strokeWidth={1.5} className="mt-0.5 h-[18px] w-[18px] shrink-0 text-primary-ink" />
            <p className="text-sm font-medium text-primary-ink">
              {paymentFailed ? "Payment failed — try again" : "Payment required"}
            </p>
          </div>
          <InkCta onClick={() => setPayOpen(true)}>Pay {sym}{order.pricing.total}</InkCta>
          <PaymentSheet
            open={payOpen}
            onOpenChange={setPayOpen}
            orderId={order.id}
            orderNumber={order.order_number}
            amountLabel={`${sym}${order.pricing.total}`}
            onDone={onPaymentVerified}
          />
        </div>
      )}

      {settling && (
        <div className="flex items-center gap-3 rounded-2xl bg-primary/5 px-4 py-3">
          <Loader2 className="h-4 w-4 animate-spin text-primary-ink" />
          <p className="text-sm">{checkingPayment ? "Confirming your payment — this updates automatically." : "Payment received — passing your order to production."}</p>
        </div>
      )}

      {showEscrow && <EscrowPanel orderId={order.id} money={(v) => `${sym}${v}`} />}

      {/* Section tabs */}
      <div className="flex gap-6 border-b border-border">
        {(["items", "shipping", "timeline"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setSection(s)}
            className={`-mb-px min-h-[44px] border-b px-0.5 text-sm capitalize transition-all duration-300 ease-[var(--ease-silk)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/30 ${
              section === s
                ? "border-primary font-medium text-foreground"
                : "border-transparent font-normal text-muted-foreground hover:text-foreground"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Items */}
      {section === "items" && (
        <div className="space-y-10 animate-silk-rise">
          <div>
          {order.items.map((item) => (
            <div key={item.id} className="flex items-center gap-4 border-b border-border py-4">
              <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-muted">
                {item.mockup_url ? (
                  <img src={item.mockup_url} alt={item.product_name} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <Package strokeWidth={1.5} className="h-5 w-5 text-muted-foreground/40" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium tracking-tight">{item.product_name}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs font-normal text-muted-foreground">
                  {item.color_hex && <ColorDot hex={item.color_hex} size={12} title={item.color_name} />}
                  {item.size} · {item.color_name} · ×{item.quantity}
                </p>
              </div>
              <p className="text-sm font-medium tabular">{sym}{item.subtotal}</p>
            </div>
          ))}
          </div>

          {/* Pricing summary */}
          <div className="space-y-3">
            {[
              { label: "Subtotal", value: `${sym}${order.pricing.subtotal}` },
              {
                label: "Shipping",
                value: `${sym}${order.pricing.shipping_cost}`,
              },
              ...(parseFloat(order.pricing.discount) > 0
                ? [{ label: "Discount", value: `-${sym}${order.pricing.discount}` }]
                : []),
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between text-sm font-normal">
                <span className="text-muted-foreground">{label}</span>
                <span className="tabular">{value}</span>
              </div>
            ))}
            <div className="flex justify-between border-t border-border pt-4 text-base font-semibold">
              <span>Total</span>
              <span className="tabular">{sym}{order.pricing.total}</span>
            </div>
          </div>
        </div>
      )}

      {/* Shipping */}
      {section === "shipping" && (
        <div className="space-y-10 animate-silk-rise">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium">
              {order.shipping.delivery_type === "pickup" ? (
                <><MapPin strokeWidth={1.5} className="h-[18px] w-[18px] text-primary-ink" />Pickup</>
              ) : (
                <><Truck strokeWidth={1.5} className="h-[18px] w-[18px] text-primary-ink" />Delivery</>
              )}
            </div>

            {order.shipping.address && (
              <div className="text-sm font-normal text-muted-foreground space-y-1">
                <p className="font-medium text-foreground">{order.shipping.address.full_name}</p>
                <p>{order.shipping.address.street}</p>
                <p>{order.shipping.address.city_name}, {order.shipping.address.country_name}</p>
                <p>{order.shipping.address.phone}</p>
              </div>
            )}

            {order.shipping.pickup_location && (
              <div className="text-sm font-normal text-muted-foreground space-y-1">
                <p className="font-medium text-foreground">{order.shipping.pickup_location.name}</p>
                <p>{order.shipping.pickup_location.address}</p>
                {order.shipping.pickup_location.landmark && (
                  <p className="text-xs">{order.shipping.pickup_location.landmark}</p>
                )}
                <p className="mt-1 text-xs text-primary-ink">{order.shipping.pickup_location.instructions}</p>
              </div>
            )}

            {order.shipping.vendor && (
              <p className="text-xs text-muted-foreground">
                {order.shipping.vendor}
                {order.shipping.service_level && ` · ${order.shipping.service_level}`}
              </p>
            )}
          </div>

          {order.customer_note && (
            <div>
              <p className="silk-eyebrow mb-2">Your note</p>
              <p className="text-sm">{order.customer_note}</p>
            </div>
          )}
        </div>
      )}

      {/* Timeline */}
      {section === "timeline" && (
        <div className="animate-silk-rise pt-2">
          {orderSteps.map((step, i) => (
            <TimelineStep
              key={step.key}
              label={step.label}
              date={step.date}
              done={i < activeStepIdx}
              active={i === activeStepIdx}
              last={i === orderSteps.length - 1}
            />
          ))}
        </div>
      )}

      {/* Action buttons */}
      <div className="flex gap-2">
        {order.can_cancel && (
          <Button
            variant="destructive"
            className="flex-1 rounded-full text-sm"
            disabled={cancelPending}
            onClick={onCancel}
          >
            {cancelPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Cancel Order"}
          </Button>
        )}
      </div>
    </div>
  );
}
