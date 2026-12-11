// src/features/checkout/components/StepPayment.tsx
//
// Final checkout step. The order already exists (`pending_payment`); the shared PaymentPanel runs
// method → reference → receipt → verify. If the buyer leaves, the order stays payable from My Orders.

import { InkCta } from "@/shared/components/InkCta";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/shared/components/ConfirmModal";
import { appToast as toast } from "@/lib/toaster";
import { formatPrice } from "@/lib/format";
import { PaymentSheet } from "@/features/payment/components/PaymentSheet";
import { ordersApi } from "@/features/orders/api";
import { orderKeys } from "@/features/orders/queries";
import { useCheckoutStore } from "../store";
import { PayByNote, invoiceLapsed } from "@/features/orders/components/PayByNote";

export function StepPayment() {
  const order = useCheckoutStore((s) => s.order);
  const reset = useCheckoutStore((s) => s.reset);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [confirm, confirmModal] = useConfirm();
  const [paid, setPaid] = useState(false); // verified or accepted for manual review
  const [sheetOpen, setSheetOpen] = useState(false);
  const orderId = order?.id;
  // Open the payment sheet as soon as the order exists; it can be reopened with "Pay now".
  useEffect(() => { if (orderId) setSheetOpen(true); }, [orderId]);

  const cancel = useMutation({
    mutationFn: (reason: string) => ordersApi.cancel(order!.id, reason),
    onSuccess: () => {
      toast.success("Order cancelled");
      qc.invalidateQueries({ queryKey: orderKeys.all });
      setSheetOpen(false);
      reset();
      navigate({ to: "/orders" });
    },
    onError: (e: Error) => toast.error(e.message || "Could not cancel this order"),
  });

  if (!order) return null;

  // Only mark paid once the buyer dismisses the result: re-rendering the page mid-result is what made the sheet jump.
  const onDone = () => {};

  const handleCancel = async () => {
    const { confirmed, value } = await confirm({
      title: "Cancel this order?",
      description: "This cannot be undone.",
      confirmLabel: "Cancel order",
      cancelLabel: "Keep order",
      danger: true,
      input: { label: "Why are you cancelling?", placeholder: "Tell us the reason", required: true },
    });
    if (confirmed) cancel.mutate(value);
  };

  const goOrders = () => {
    reset();
    navigate({ to: "/orders" });
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
        className="flex h-full min-h-0 flex-col"
      >
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-8 pt-6 no-scrollbar sm:px-2">
          <div className="animate-silk-rise py-10 text-center">
            <p className="silk-eyebrow">Amount due</p>
            <p className="mt-3 text-5xl font-medium tracking-tight tabular">{formatPrice(order.total, order.currency)}</p>
            <p className="mt-3 text-xs text-muted-foreground tabular">Order {order.orderNumber}</p>
          </div>
          {paid && <p role="status" className="text-center text-sm text-muted-foreground">Payment received for order {order.orderNumber}.</p>}
        </div>

        <div className="silk-bar shrink-0 space-y-2 border-t border-border px-5 pb-[calc(max(env(safe-area-inset-bottom),var(--tg-safe-area-bottom,0px))+0.75rem)] pt-3 sm:px-6">
          {paid ? (
            <>
              <InkCta onClick={goOrders}>View my orders</InkCta>
              <Button variant="ghost" className="w-full" onClick={() => { reset(); navigate({ to: "/marketplace" }); }}>
                Continue shopping
              </Button>
            </>
          ) : (
            <>
              <PayByNote expiresAt={order.invoice?.expiresAt} status={order.invoice?.status} />
              {!invoiceLapsed(order.invoice ? { expires_at: order.invoice.expiresAt, status: order.invoice.status } : null) && <InkCta onClick={() => setSheetOpen(true)}>Pay now</InkCta>}
              <div className="flex items-center justify-center gap-6">
                <button onClick={goOrders} className="min-h-11 text-xs text-muted-foreground transition-colors hover:text-foreground">
                  Pay later from My Orders
                </button>
                <button
                  onClick={handleCancel}
                  disabled={cancel.isPending}
                  className="min-h-11 text-xs text-muted-foreground transition-colors hover:text-destructive disabled:opacity-50"
                >
                  {cancel.isPending ? "Cancelling order…" : "Cancel order"}
                </button>
              </div>
            </>
          )}
        </div>
      </motion.div>
      <PaymentSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        orderId={order.id}
        orderNumber={order.orderNumber}
        amountLabel={formatPrice(order.total, order.currency)}
        onDone={onDone}
        onFinished={() => { setPaid(true); qc.invalidateQueries({ queryKey: orderKeys.all }); reset(); navigate({ to: "/order/$orderId", params: { orderId: order.id } }); }}
        failureActions={[
          { label: "Pay later", variant: "secondary", onClick: () => { setSheetOpen(false); goOrders(); } },
          { label: "Cancel order", variant: "danger", onClick: () => { void handleCancel(); } },
        ]}
      />
      {confirmModal}
    </>
  );
}
