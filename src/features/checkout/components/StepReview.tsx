// src/features/checkout/components/StepReview.tsx

import { Tip } from "@/components/ui/tip";
import { ColorDot } from "@/shared/components/ColorDot";
import { InkCta } from "@/shared/components/InkCta";
import { useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Loader2,
  Shield,
  Palette,
  AlertCircle,
  Check,
  Ticket,
} from "lucide-react";
import { useCheckoutStore } from "../store";
import { useCart } from "@/features/market/store";
import { useQuery } from "@tanstack/react-query";
import { checkoutApi } from "../api";
import { buildCheckoutBody, resolveCurrencyId } from "../body";
import { formatPrice } from "@/lib/format";
import { ApiError } from "@/shared/api/client";
import { appToast as toast } from "@/lib/toaster";
import { haptics } from "@/shared/lib/haptics";

interface Props {
  mockupUrl?: string;
  mockupUrls?: string[]; // All captured mockup images
  onContinue: () => void;
}

export function StepReview({ mockupUrl, mockupUrls = [], onContinue }: Props) {
  const {
    origin,
    cartItems,
    productName,
    variants,
    selectedVariants,
    artworks,
    printAreas,
    shippingAddress,
    fulfillmentType,
    selectedVendorCode,
    selectedPickupId,
    shippingOptions,
    cities,
    currencySymbol,
    couponCode,
    setCouponCode,
    setOrder,
    setCreatingOrder,
    creatingOrder,
    setFieldErrors,
    goBack,
    getOrderItems,
    getTotalQuantity,
  } = useCheckoutStore();

  const clearCart = useCart((s) => s.clear);

  const isCartOrigin = origin === "cart";
  const totalQty = getTotalQuantity();

  // One idempotency key per distinct order request; reused when the same request is retried.
  const idem = useRef({ sig: "", key: "" });

  const primaryMockup = useMemo(
  () => mockupUrls[0] ?? mockupUrl ?? null,
    [mockupUrls, mockupUrl],
  );

  const selectedItems = useMemo(() => {
    if (isCartOrigin) {
      return cartItems.map((line) => ({
        key: `${line.designId}:${line.variantId}`,
        designId: line.designId,
        variantId: line.variantId,
        title: line.title,
        thumbnailUrl: line.thumbnailUrl,
        colorHex: line.colorHex,
        colorName: line.colorName,
        size: line.size,
        quantity: line.quantity,
      }));
    }
    const items: Array<{
      key: string; designId: string; variantId: string; title: string; thumbnailUrl?: string; colorHex: string; colorName: string;
      size: string; quantity: number;
    }> = [];
    for (const sel of selectedVariants.values()) {
      const variant = variants.find((v) => v.id === sel.variantId);
      if (variant) {
        items.push({
          key: variant.id,
          designId: useCheckoutStore.getState().productId,
          variantId: variant.id,
          title: productName,
          thumbnailUrl: undefined,
          colorHex: variant.color.hex,
          colorName: variant.color.name,
          size: variant.size,
          quantity: sel.quantity,
        });
      }
    }
    return items;
  }, [isCartOrigin, cartItems, selectedVariants, variants, productName]);

  // Totals come from the server (`POST /orders/checkout/validate/`) — never computed here.
  const orderItems = getOrderItems();
  const body = useMemo(
    () =>
      buildCheckoutBody({
        items: orderItems,
        shippingAddress,
        fulfillmentType,
        selectedVendorCode,
        selectedPickupId,
        shippingOptions,
        cities,
        currencyId: undefined,
        couponCode,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [orderItems.length, JSON.stringify(orderItems.map((i) => [i.designId, i.variantId, i.quantity])), shippingAddress, fulfillmentType, selectedVendorCode, selectedPickupId, shippingOptions, cities, couponCode],
  );
  const [payCourier, setPayCourier] = useState(false);
  const codAllowed = fulfillmentType === "delivery" && !!shippingOptions?.delivery.find((d) => d.vendorCode === selectedVendorCode)?.codAvailable;
  const cod = payCourier && codAllowed;
  const finalBody = useMemo(() => (body && cod ? { ...body, delivery_fee_mode: "cod" as const } : body), [body, cod]);
  const quoteQ = useQuery({
    queryKey: ["checkout-quote", finalBody],
    queryFn: async () => checkoutApi.validate({ ...finalBody!, currency_id: await resolveCurrencyId() }, { symbol: currencySymbol }),
    enabled: !!finalBody,
    staleTime: 30_000,
    retry: false,
  });
  const quote = quoteQ.data;
  const cur = quote?.currency ?? { code: "", symbol: currencySymbol, decimal_places: 2 };
  const money = (v?: string) => (v == null ? "—" : formatPrice(v, cur));
  const lineTotalOf = (designId: string, variantId: string) =>
    quote?.lines.find((l) => l.designId === designId && l.variantId === variantId)?.lineTotal;
  const quoteError = quoteQ.error instanceof Error ? quoteQ.error.message : null;

  // Coupon: the server decides. Assumed contract — validate echoes `coupon: { code, discount, status }`, where status
  // "applied" (or "valid") means it worked; any other status is shown to the buyer as the reason it did not.
  const [couponOpen, setCouponOpen] = useState(!!couponCode);
  const [couponDraft, setCouponDraft] = useState(couponCode);
  const couponInfo = quote?.coupon ?? null;
  const couponOk = !!couponInfo && /^(applied|valid|ok|active)$/i.test(couponInfo.status);
  const couponProblem = couponCode
    ? quoteError
      ? quoteError
      : couponInfo && !couponOk
        ? couponInfo.status.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())
        : null
    : null;
  const applyCoupon = () => {
    const code = couponDraft.trim().toUpperCase().replace(/\s+/g, "");
    if (!code) return;
    haptics.impactOccurred("light");
    setCouponCode(code);
  };
  const removeCoupon = () => {
    setCouponCode("");
    setCouponDraft("");
    setCouponOpen(false);
  };

  const selectedDelivery = shippingOptions?.delivery.find((d) => d.vendorCode === selectedVendorCode);
  const selectedPickup = shippingOptions?.pickup.find((p) => p.locationId === selectedPickupId);

  const handlePlaceOrder = async () => {
    setCreatingOrder(true);
    setFieldErrors({});

    try {
      if (!finalBody) throw new Error("Choose a delivery option first");
      // Same request → same key (safe retries); a changed request gets a fresh key.
      const sig = JSON.stringify(finalBody);
      if (idem.current.sig !== sig) idem.current = { sig, key: crypto.randomUUID() };
      const order = await checkoutApi.createOrder({ ...finalBody, currency_id: await resolveCurrencyId() }, idem.current.key);

      setOrder(order);
      if (isCartOrigin) clearCart();
      haptics.impactOccurred('light');
      onContinue();
    } catch (e: any) {
      if (e instanceof ApiError && e.fields && Object.keys(e.fields).length > 0) {
        // Field-level problems (e.g. pickup_location_id) belong on the shipping step.
        toast.error(e.message || "Please review your delivery details");
        goBack();
      } else {
        toast.error(e?.message ?? "Failed to create order");
      }
    } finally {
      setCreatingOrder(false);
    }
  };

  const activePrintAreas = printAreas.filter((p) => artworks[p.id]?.decalUrl);
  const row = "flex items-baseline justify-between gap-4 py-2 text-sm";
  return (
    <motion.div
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -24 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="flex h-full min-h-0 flex-col"
    >
      {/* Scrollable content */}
      <div className="min-h-0 flex-1 space-y-10 overflow-y-auto px-5 pb-8 pt-4 no-scrollbar sm:px-2">
        <p className="text-sm font-normal text-muted-foreground">Double-check everything before placing your order.</p>

        {/* Items */}
        <section className="animate-silk-rise space-y-4">
          <h3 className="silk-eyebrow">Your order</h3>
          <ul className="space-y-4">
            {selectedItems.map((item) => (
              <li key={item.key} className="flex items-start gap-4">
                <div
                  className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl"
                  style={{ background: `color-mix(in oklab, ${item.colorHex || "var(--primary)"} 14%, var(--background))` }}
                >
                  {(item.thumbnailUrl ?? primaryMockup) && <img src={(item.thumbnailUrl ?? primaryMockup) as string} alt={item.title} className="h-full w-full object-contain" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <p className="truncate text-base font-medium tracking-tight">{item.title}</p>
                    <span className="shrink-0 text-base font-semibold tabular">{money(lineTotalOf(item.designId, item.variantId))}</span>
                  </div>
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground tabular">
                    <ColorDot hex={item.colorHex} size={12} title={item.colorName} />
                    {item.colorName} · {item.size} · × {item.quantity}
                  </p>
                  {activePrintAreas.length > 0 && !isCartOrigin && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {activePrintAreas.map((area) => (
                        <Tip key={area.id} label="Area of the item where your design is produced"><span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-[11px] text-muted-foreground">
                          <Palette className="h-3 w-3" strokeWidth={1.5} />
                          {area.name}
                        </span></Tip>
                      ))}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <div className="flex items-center justify-between gap-3 rounded-3xl bg-muted px-4 py-3">
          <p className="text-sm font-medium">Arriving in 3–5 days</p>
        </div>

        {/* Shipping */}
        <section className="animate-silk-rise space-y-3" style={{ animationDelay: "60ms" }}>
          <h3 className="silk-eyebrow">{fulfillmentType === "delivery" ? "Delivery" : "Pickup"}</h3>
          {fulfillmentType === "delivery" ? (
            <div className="divide-y divide-border border-y border-border text-sm">
              <div className={row}>
                <span className="text-muted-foreground">Name</span>
                <span className="text-right">{shippingAddress.fullName}</span>
              </div>
              <div className={row}>
                <span className="text-muted-foreground">Phone</span>
                <span className="text-right tabular">{shippingAddress.phone}</span>
              </div>
              <div className={row}>
                <span className="text-muted-foreground">Address</span>
                <span className="text-right">{shippingAddress.street}, {shippingAddress.cityName}</span>
              </div>
              {selectedDelivery && (
                <div className={row}>
                  <span className="text-muted-foreground">Courier</span>
                  <span className="text-right">{selectedDelivery.vendorName} · {selectedDelivery.serviceName}</span>
                </div>
              )}
            </div>
          ) : (
            <div className="divide-y divide-border border-y border-border text-sm">
              <div className={row}>
                <span className="text-muted-foreground">Location</span>
                <span className="text-right">{selectedPickup?.name}</span>
              </div>
              {selectedPickup?.address && (
                <div className={row}>
                  <span className="text-muted-foreground">Address</span>
                  <span className="text-right">{selectedPickup.address}</span>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Price breakdown */}
        <section className="animate-silk-rise space-y-3" style={{ animationDelay: "120ms" }}>
          <h3 className="silk-eyebrow">Summary</h3>
          <div className="text-sm">
            <div className={row}>
              <span className="text-muted-foreground">Subtotal ({totalQty} item{totalQty !== 1 ? "s" : ""})</span>
              <span className="tabular">{quoteQ.isLoading ? "…" : money(quote?.subtotal)}</span>
            </div>
            <div className={row}>
              <span className="text-muted-foreground">Shipping</span>
              <span className="tabular">
                {quoteQ.isLoading ? "…" : quote ? (quote.deliveryFeeMode === "cod" ? "Pay courier" : parseFloat(quote.shipping) === 0 ? "Free" : money(quote.shipping)) : "—"}
              </span>
            </div>
            <div className={row}>
              <span className="text-muted-foreground">Service fee</span>
              <span className="text-emerald">Free</span>
            </div>
            {quote?.deliveryFeeMode === "cod" && parseFloat(quote.deliveryFeeDue) > 0 && (
              <div className={row}>
                <span className="text-muted-foreground">Due to courier on delivery</span>
                <span className="tabular">{money(quote.deliveryFeeDue)}</span>
              </div>
            )}
            {quote && Math.abs(parseFloat(quote.discount)) > 0 && (
              <div className={row}>
                <span className="text-muted-foreground">Discount{couponOk && couponInfo ? ` (${couponInfo.code})` : ""}</span>
                <span className="tabular text-emerald">-{money(quote.discount.replace(/^-/, ""))}</span>
              </div>
            )}
            <div className="mt-2 flex items-baseline justify-between gap-4 pt-3">
              <span className="text-base font-medium">Total</span>
              <span className="text-2xl font-semibold tracking-tight tabular">{quoteQ.isLoading ? "…" : money(quote?.total)}</span>
            </div>
          </div>
          {!couponOpen ? (
            <button type="button" onClick={() => setCouponOpen(true)} className="flex min-h-11 items-center gap-2 text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline">
              <Ticket className="h-4 w-4" strokeWidth={1.5} />
              Have a coupon code?
            </button>
          ) : (
            <div className="space-y-2">
              {couponCode ? (
                <div className="silk-flat flex min-h-11 items-center justify-between gap-3 rounded-3xl bg-card px-4 py-2.5 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    {quoteQ.isFetching ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" strokeWidth={1.5} /> : couponOk ? <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-green-500 text-white"><Check className="h-3 w-3" strokeWidth={2.5} /></span> : <AlertCircle className="h-4 w-4 shrink-0 text-destructive" strokeWidth={1.5} />}
                    <span className="truncate font-medium tracking-wide">{couponCode}</span>
                    {couponOk && couponInfo && Math.abs(parseFloat(couponInfo.discount)) > 0 && <span className="tabular text-emerald">-{money(couponInfo.discount.replace(/^-/, ""))}</span>}
                  </span>
                  <button type="button" onClick={removeCoupon} className="min-h-11 shrink-0 px-1 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                    Remove
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    applyCoupon();
                  }}
                  className="flex gap-2"
                >
                  <input
                    value={couponDraft}
                    onChange={(e) => setCouponDraft(e.target.value)}
                    placeholder="Coupon code"
                    aria-label="Coupon code"
                    autoCapitalize="characters"
                    autoCorrect="off"
                    spellCheck={false}
                    maxLength={40}
                    className="h-11 min-w-0 flex-1 rounded-2xl bg-muted px-4 text-sm uppercase tracking-wide outline-none placeholder:normal-case placeholder:tracking-normal focus-visible:ring-1 focus-visible:ring-foreground/30"
                  />
                  <button type="submit" disabled={!couponDraft.trim()} className="h-11 shrink-0 rounded-full bg-foreground px-5 text-sm font-medium text-background transition-opacity disabled:opacity-40">
                    Apply
                  </button>
                </form>
              )}
              {couponProblem && (
                <p className="flex items-center gap-1.5 text-xs text-destructive">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                  {couponProblem}
                </p>
              )}
            </div>
          )}
          {codAllowed && (
            <label className="silk-flat flex min-h-11 cursor-pointer items-start gap-3 rounded-3xl bg-card p-4 text-xs">
              <input type="checkbox" checked={payCourier} onChange={(e) => setPayCourier(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--emerald)]" />
              <span>
                <span className="block text-sm font-medium text-foreground">Pay the courier on delivery</span>
                <span className="text-muted-foreground">The delivery fee is not charged now; you pay it in cash when your order arrives.</span>
              </span>
            </label>
          )}
          {quoteError && !couponCode && (
            <p className="flex items-center gap-1.5 text-xs text-destructive">
              <AlertCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
              {quoteError}
            </p>
          )}
          <p className="text-[11px] text-muted-foreground">Prices and delivery are calculated by our server.</p>
        </section>

        {/* Security note */}
        <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
          <Shield className="h-4 w-4 shrink-0 text-emerald" strokeWidth={1.5} />
          <span>Pay by bank transfer or mobile money, then upload your receipt to verify.</span>
        </div>
      </div>

      {/* Pinned summary + CTA */}
      <div className="silk-bar shrink-0 border-t border-border px-5 pb-[calc(max(env(safe-area-inset-bottom),var(--tg-safe-area-bottom,0px))+0.75rem)] pt-3 sm:px-6">
        <div className="mb-3 flex items-baseline justify-between text-sm">
          <span className="text-muted-foreground tabular">{totalQty} item{totalQty !== 1 ? "s" : ""}</span>
          <span className="font-medium tabular">{quoteQ.isLoading ? "…" : money(quote?.total)}</span>
        </div>
        <InkCta onClick={handlePlaceOrder} disabled={creatingOrder || !quote || !!couponProblem} icon={creatingOrder ? <Loader2 className="h-[18px] w-[18px] animate-spin" strokeWidth={1.5} /> : undefined}>
          {creatingOrder ? "Creating order…" : `Place order${quote ? ` · ${money(quote.total)}` : ""}`}
        </InkCta>
      </div>
    </motion.div>
  );
}
