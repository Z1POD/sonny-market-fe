// src/features/orders/components/OrderDetailPage.tsx — a full page (route /order/$orderId), not a sheet

import { safeBack } from "@/shared/lib/navigation";
import { ColorDot } from "@/shared/components/ColorDot";
import { Tip } from "@/components/ui/tip";
import { createPortal } from "react-dom";
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useRouter } from "@tanstack/react-router";
import {
  Truck, MapPin,
  Loader2, AlertCircle,
  Package, RotateCw,
} from "lucide-react";
import { appToast as toast } from "@/lib/toaster";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { StageBand } from "@/shared/components/StageBand";
import { InkCta } from "@/shared/components/InkCta";
import { orderDetailQuery, orderKeys } from "../queries";
import { ordersApi } from "../api";
import type { OrderDetail } from "../api";
import { useConfirm } from "@/shared/components/ConfirmModal";

import { useCheckoutStore } from "@/features/checkout/store";
import { PaymentSheet } from "@/features/payment/components/PaymentSheet";
import { EscrowPanel } from "@/features/escrow/EscrowPanel";
import { ORDER_STATUS_LABEL } from "../api";
import { OrderPaymentDetails } from "./OrderPaymentDetails";
import { PayByNote, invoiceLapsed } from "./PayByNote";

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

//     Page

export function OrderDetailPage({ orderId }: { orderId: string }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const router = useRouter();
  const [confirm, ConfirmModal] = useConfirm();
  const [section, setSection] = useState<"items" | "shipping" | "timeline">("items");
  const [footerEl, setFooterEl] = useState<HTMLElement | null>(null);

  // Poll for up to 30s after opening while a just-paid order settles (see orderDetailQuery).
  const openedAt = useMemo(() => Date.now(), [orderId]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data: order, isLoading, error } = useQuery(orderDetailQuery(orderId, openedAt));

  const cancelMutation = useMutation({
    mutationFn: (reason: string) => ordersApi.cancel(orderId, reason),
    onSuccess: () => {
      toast.success("Order cancelled");
      queryClient.invalidateQueries({ queryKey: orderKeys.all });
    },
    onError: (e: Error) => toast.error(e.message || "Cannot cancel this order"),
  });

  /** Resolves true once cancelled (used by the payment sheet's "Cancel order" button too). */
  const handleCancel = async (): Promise<boolean> => {
    const { confirmed, value } = await confirm({
      title: "Cancel this order?",
      description: "This cannot be undone. A refund will be processed if payment was already made.",
      confirmLabel: "Cancel order",
      cancelLabel: "Keep order",
      danger: true,
      input: { label: "Why are you cancelling?", placeholder: "Tell us the reason", required: true },
    });
    if (!confirmed) return false;
    try {
      await cancelMutation.mutateAsync(value);
      return true;
    } catch {
      return false;
    }
  };

  const goBack = () => {
    safeBack(router, "/orders");
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-background md:pt-20">
      <PageHeader title="Order" backFallback="/orders" onBack={goBack} className="[&>div]:!h-14" />
      <StageBand
        className="[&>div]:!pb-3 [&>div]:!pt-2 md:[&>div]:!pt-4"
        inner="max-w-[640px]"
        eyebrow="Order"
        title={<span className="tabular">{order?.order_number ?? "—"}</span>}
      >
        {order && (
          <div className="mt-5 flex items-end justify-between animate-silk-rise">
            <div>
              <p className="silk-eyebrow">Status</p>
              <p className="mt-1.5 flex items-center gap-2 text-[15px] font-medium tracking-tight">
                <Tip label="Current order status"><span className={`h-2 w-2 rounded-full ${statusDot(order.status)}`} aria-hidden /></Tip>
                {STATUS_LABELS[order.status] ?? order.status}
              </p>
            </div>
            <div className="text-right">
              <p className="silk-eyebrow">Total</p>
              <p className="mt-1.5 text-[15px] font-medium tabular tracking-tight">{order.pricing.currency.symbol} {order.pricing.total}</p>
            </div>
          </div>
        )}
      </StageBand>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <div className="mx-auto w-full max-w-[640px] px-5 pb-12 pt-6 md:px-10">
        {isLoading ? (
          <div className="space-y-6 pt-2">
            <div className="h-12 animate-pulse rounded-2xl bg-muted" />
            <div className="h-24 animate-pulse rounded-2xl bg-muted" />
            <div className="h-40 animate-pulse rounded-2xl bg-muted" />
          </div>
        ) : !order ? (
          <div className="space-y-4 py-24 text-center">
            <p className="silk-display text-[26px]">Order not found</p>
            <p className="text-sm font-normal text-muted-foreground">
              {(error as { status?: number } | null)?.status === 404
                ? "This order is no longer available. Unpaid orders are cancelled and removed once their invoice expires."
                : error instanceof Error ? error.message : "We couldn't find this order."}
            </p>
            <Button variant="outline" className="rounded-full" onClick={() => navigate({ to: "/orders" })}>Back to my orders</Button>
          </div>
        ) : (
          <OrderDetailContent
            order={order}
            section={section}
            setSection={setSection}
            onCancel={() => { void handleCancel(); }}
            cancelOrder={handleCancel}
            cancelPending={cancelMutation.isPending}
            footerEl={footerEl}
            onPaymentVerified={() => {
              queryClient.invalidateQueries({ queryKey: orderKeys.all });
            }}
          />
        )}
      </div>
      </div>
      {/* Pinned actions (pay / re-order / cancel) render here and never scroll away. */}
      <footer
        ref={setFooterEl}
        className="silk-bar shrink-0 border-t border-border px-5 pb-[calc(max(env(safe-area-inset-bottom),var(--tg-safe-area-bottom,0px))+0.75rem)] pt-3 empty:hidden"
      />
      {ConfirmModal}
    </div>
  );
}

//     Content                                                                   

function OrderDetailContent({
  order,
  section,
  setSection,
  onCancel,
  cancelOrder,
  cancelPending,
  footerEl,
  onPaymentVerified,
}: {
  order: OrderDetail;
  section: "items" | "shipping" | "timeline";
  setSection: (s: "items" | "shipping" | "timeline") => void;
  onCancel: () => void;
  /** Confirm + cancel; resolves true when the order was cancelled. */
  cancelOrder: () => Promise<boolean>;
  cancelPending: boolean;
  footerEl: HTMLElement | null;
  onPaymentVerified: () => void;
}) {
  const sym = order.pricing.currency.symbol + " ";
  const [payOpen, setPayOpen] = useState(false);
  const showEscrow = ["confirmed", "sent_for_production", "in_production", "ready_for_delivery", "in_transit", "delivered", "completed", "disputed", "refunded"].includes(order.status);
  const needsPayment = order.status === "pending_payment" && order.payment_status !== "processing";
  const paymentFailed = order.status === "pending_payment" && order.payment_status === "failed";
  const reorderable = order.status === "delivered" || order.status === "completed";
  const startCheckoutFromCart = useCheckoutStore((s) => s.startCheckoutFromCart);
  const onReorder = () => {
    const lines = order.items
      .filter((i) => i.design_id)
      .map((i) => ({
        productId: i.design_id!,
        designId: i.design_id!,
        variantId: i.variant_id ?? "",
        title: i.product_name,
        thumbnailUrl: i.mockup_url || undefined,
        colorName: i.color_name,
        colorHex: i.color_hex,
        size: i.size,
        quantity: i.quantity,
        unitPrice: parseFloat(i.unit_price) || 0,
        currencySymbol: order.pricing.currency.symbol,
      }));
    if (lines.length === 0) {
      toast.error("We can't re-order this one automatically.");
      return;
    }
    startCheckoutFromCart(lines);
  };
  const checkingPayment = order.status === "pending_payment" && order.payment_status === "processing";
  const settling = checkingPayment || order.status === "confirmed";

  // Timeline = the order's state history (one entry per status change).
  const orderSteps = order.history.length
    ? order.history.map((h, i) => ({ key: `${h.status}-${i}`, label: ORDER_STATUS_LABEL[h.status] ?? h.status, date: h.at }))
    : [{ key: "created", label: "Order placed", date: order.created_at }];
  const activeStepIdx = orderSteps.length - 1;

  return (
    <div className="space-y-10">
      {/* Payment — same panel as checkout's payment step */}
      {needsPayment && (
        <div className="space-y-3">
          <div className="flex items-start gap-2 rounded-2xl bg-primary/10 px-4 py-3">
            <AlertCircle strokeWidth={1.5} className="mt-0.5 h-[18px] w-[18px] shrink-0 text-primary-ink" />
            <p className="text-sm font-medium text-primary-ink">
              {paymentFailed ? "Payment failed — try again" : "Payment required"}
              {paymentFailed && order.payment_rejection && <span className="mt-0.5 block text-xs font-normal">{order.payment_rejection}</span>}
            </p>
          </div>
        </div>
      )}

      {/* Always mounted: the order refetch after payment flips `needsPayment`, and unmounting here would
          throw away the result screen the buyer is still reading. Data refreshes only when it is dismissed. */}
      <PaymentSheet
        open={payOpen}
        onOpenChange={setPayOpen}
        orderId={order.id}
        orderNumber={order.order_number}
        amountLabel={`${sym}${order.pricing.total}`}
        onFinished={onPaymentVerified}
        failureActions={[
          { label: "Pay later", onClick: () => setPayOpen(false), variant: "secondary" },
          { label: "Cancel order", variant: "danger", onClick: async () => { if (await cancelOrder()) setPayOpen(false); } },
        ]}
      />

      {settling && (
        <div className="flex items-center gap-3 rounded-2xl bg-primary/5 px-4 py-3">
          <Loader2 className="h-4 w-4 animate-spin text-primary-ink" />
          <p className="min-w-0 flex-1 text-sm">{checkingPayment ? "Confirming your payment — this updates automatically." : "Payment received — passing your order to production."}</p>
          {checkingPayment && (
            <button type="button" onClick={() => setPayOpen(true)} className="shrink-0 min-h-9 rounded-full px-3 text-xs font-medium text-primary-ink hover:bg-primary/10">
              Check again
            </button>
          )}
        </div>
      )}


      {showEscrow && <EscrowPanel orderId={order.id} money={(v) => `${sym}${v}`} />}

      {/* Section tabs */}
      <div className="flex gap-2" role="tablist" aria-label="Order sections">
        {(["items", "shipping", "timeline"] as const).map((s) => (
          <button
            key={s}
            role="tab"
            aria-selected={section === s}
            onClick={() => setSection(s)}
            className={`min-h-[44px] rounded-full px-5 text-[13px] capitalize transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/30 ${
              section === s
                ? "bg-foreground font-medium text-background"
                : "bg-muted font-normal text-muted-foreground hover:text-foreground"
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
                value: order.pricing.delivery_fee_mode === "cod" ? "Pay courier" : `${sym}${order.pricing.shipping_cost}`,
              },
              ...(Math.abs(parseFloat(order.pricing.discount)) > 0
                ? [{ label: "Discount", value: `-${sym}${order.pricing.discount.replace(/^-/, "")}` }]
                : []),
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between text-sm font-normal">
                <span className="text-muted-foreground">{label}</span>
                <span className="tabular">{value}</span>
              </div>
            ))}
            <div className="flex items-baseline justify-between border-t border-border pt-4 text-base font-medium">
              <span>Total</span>
              <span className="tabular">{sym}{order.pricing.total}</span>
            </div>
            {order.pricing.delivery_fee_mode === "cod" && parseFloat(order.pricing.delivery_fee_due) > 0 && (
              <p className="rounded-2xl bg-primary/10 px-4 py-3 text-xs font-normal text-primary-ink">
                Pay the courier {sym}{order.pricing.delivery_fee_due} in cash on delivery (not included in the total above).
              </p>
            )}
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
          <OrderPaymentDetails order={order} symbol={sym} />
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

      {footerEl && createPortal(
        <div className="mx-auto flex w-full max-w-[640px] flex-col gap-1">
          {needsPayment && (
            <>
              <PayByNote expiresAt={order.invoice?.expires_at} status={order.invoice?.status} />
              {!invoiceLapsed(order.invoice) && <InkCta onClick={() => setPayOpen(true)}>Pay {sym}{order.pricing.total}</InkCta>}
            </>
          )}
          {reorderable && (
            <InkCta onClick={onReorder} icon={<RotateCw className="h-[18px] w-[18px]" strokeWidth={1.5} />}>Re-order</InkCta>
          )}
          {order.can_cancel && (
            <button
              className="min-h-[44px] w-full text-sm font-normal text-muted-foreground transition hover:text-destructive disabled:opacity-50"
              disabled={cancelPending}
              onClick={onCancel}
            >
              {cancelPending ? "Cancelling…" : "Cancel order"}
            </button>
          )}
        </div>,
        footerEl,
      )}
    </div>
  );
}
