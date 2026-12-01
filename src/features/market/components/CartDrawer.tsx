// src/features/market/components/CartDrawer.tsx

import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { appToast as toast } from "@/lib/toaster";
import { useCart } from "../store";
import { useAuthStore } from "@/features/auth/store";
import { useCheckoutStore } from "@/features/checkout/store";
import { formatPrice } from "@/lib/format";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";

export function CartDrawer() {
  const open = useCart((s) => s.drawerOpen);
  const close = useCart((s) => s.closeDrawer);
  const items = useCart((s) => s.items);
  const setQty = useCart((s) => s.setQty);
  const remove = useCart((s) => s.remove);
  const subtotal = useCart((s) => s.subtotal());
  const user = useAuthStore((s) => s.user);
  // const openAuth = useAuthStore((s) => s.openSheet);
  const navigate = useNavigate();

  const startCheckoutFromCart = useCheckoutStore((s) => (s as any).startCheckoutFromCart);

  const currency = items[0]?.currency;

  const onCheckout = () => {
    if (!user) {
      close();
      navigate({ to: "/login", search: { redirect: undefined } });
      toast("Sign in to continue checkout");
      return;
    }

    startCheckoutFromCart(
      items.map((i) => ({
        productId: i.product_id,
        designId: i.design_id,
        variantId: i.variant_id,
        title: i.title,
        thumbnailUrl: i.mockup_url ?? i.thumbnail_url,
        colorName: i.color_name,
        colorHex: i.color_hex,
        size: i.size,
        quantity: i.quantity,
        unitPrice: i.unit_price,
        currencySymbol: i.currency.symbol,
      })),
    );
    close();
  };

  const count = items.reduce((n, i) => n + i.quantity, 0);
  const row = "flex items-baseline justify-between gap-4 py-1.5 text-sm";

  return (
    <Drawer open={open} onOpenChange={(o) => (o ? null : close())}>
      <DrawerContent className="rounded-t-[36px] border-border bg-background">
        <DrawerHeader className="flex items-center justify-between px-5 pb-3 md:px-8">
          <button onClick={close} aria-label="Close" className="silk-flat grid h-11 w-11 place-items-center rounded-full bg-card transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15">
            <X className="h-[18px] w-[18px]" strokeWidth={1.5} />
          </button>
          <div className="text-center">
            <DrawerTitle className="text-xl font-medium tracking-tight">Your bag</DrawerTitle>
            <DrawerDescription className="sr-only">Review the pieces in your bag</DrawerDescription>
          </div>
          <span className="grid h-11 w-11 place-items-center text-sm text-muted-foreground tabular" aria-label={`${count} items`}>{count}</span>
        </DrawerHeader>

        <div className="max-h-[52dvh] overflow-y-auto px-5 py-3 md:px-8" data-no-swipe>
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
              <span className="mb-3 grid h-14 w-14 place-items-center rounded-full bg-muted">
                <ShoppingBag className="h-5 w-5 text-muted-foreground" strokeWidth={1.5} />
              </span>
              <p className="text-xl font-medium tracking-tight">Your bag is empty</p>
              <p className="text-sm text-muted-foreground">Pieces you add will wait for you here.</p>
            </div>
          ) : (
            <ul className="space-y-5">
              {items.map((item) => (
                <li key={item.cart_id} className="flex items-start gap-4">
                  <div
                    className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl"
                    style={{ background: `color-mix(in oklab, ${item.color_hex || "var(--primary)"} 14%, var(--background))` }}
                  >
                    {(item.mockup_url || item.thumbnail_url) && <img src={item.mockup_url ?? item.thumbnail_url} alt="" className="h-full w-full object-contain" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className="truncate text-base font-medium tracking-tight">{item.title}</p>
                      <p className="tabular shrink-0 text-base font-semibold">{formatPrice(item.unit_price * item.quantity, item.currency)}</p>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground tabular">
                      {item.color_name} · {item.size} · {formatPrice(item.unit_price, item.currency)} × {item.quantity}
                    </p>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="flex items-center">
                        <button onClick={() => setQty(item.cart_id, item.quantity - 1)} aria-label="Decrease quantity" className="grid h-11 w-11 place-items-center rounded-full transition-all active:scale-[0.96] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15">
                          <Minus className="h-4 w-4" strokeWidth={1.5} />
                        </button>
                        <span className="tabular w-6 text-center text-sm font-medium">{item.quantity}</span>
                        <button onClick={() => setQty(item.cart_id, item.quantity + 1)} aria-label="Increase quantity" className="grid h-11 w-11 place-items-center rounded-full bg-foreground text-background transition-all active:scale-[0.96] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15">
                          <Plus className="h-4 w-4" strokeWidth={1.5} />
                        </button>
                      </div>
                      <button onClick={() => remove(item.cart_id)} aria-label="Remove" className="grid h-11 w-11 place-items-center rounded-full text-muted-foreground transition-colors hover:text-destructive">
                        <Trash2 className="h-[18px] w-[18px]" strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="px-5 pb-[max(env(safe-area-inset-bottom),var(--tg-safe-area-bottom,0px),1.25rem)] pt-3 md:px-8">
            <div className="mb-4 flex items-center justify-between gap-3 rounded-3xl bg-muted px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">Arriving in 3–5 days</p>
                <p className="truncate text-xs text-muted-foreground">Made to order · exact date at checkout</p>
              </div>
            </div>

            <div className="mb-4">
              <div className={row}>
                <span className="text-muted-foreground">Subtotal</span>
                <span className="tabular">{formatPrice(subtotal, currency)}</span>
              </div>
              <div className={row}>
                <span className="text-muted-foreground">Delivery</span>
                <span className="text-muted-foreground">At checkout</span>
              </div>
              <div className={row}>
                <span className="text-muted-foreground">Service fee</span>
                <span className="text-emerald">Free</span>
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-4 pt-2">
                <span className="text-base font-medium">Total</span>
                <span className="tabular text-2xl font-semibold tracking-tight">{formatPrice(subtotal, currency)}</span>
              </div>
            </div>

            <button
              onClick={onCheckout}
              className="flex h-14 w-full items-center justify-between rounded-full bg-foreground pl-7 pr-2 text-[15px] font-semibold text-background transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
            >
              <span>Checkout · <span className="tabular">{formatPrice(subtotal, currency)}</span></span>
              <span className="grid h-10 w-10 place-items-center rounded-full bg-background/15">
                <ArrowRight className="h-[18px] w-[18px]" strokeWidth={1.5} />
              </span>
            </button>
          </div>
        )}
      </DrawerContent>
    </Drawer>
  );
}
