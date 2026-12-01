// src/features/checkout/components/StepVariantQuantity.tsx

import { InkCta } from "@/shared/components/InkCta";
import { useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Minus, Plus, ChevronRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCheckoutStore } from "../store";
import type { CheckoutVariant } from "../types";

interface Props {
  variants: CheckoutVariant[];
  onContinue: () => void;
}

const slideVariants = {
  enter: (direction: number) => ({
    x: direction > 0 ? 24 : -24,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (direction: number) => ({
    x: direction > 0 ? -24 : 24,
    opacity: 0,
  }),
};

export function StepVariantQuantity({ variants, onContinue }: Props) {
  const {
    selectedColors,
    selectedSizes,
    selectedVariants,
    toggleColor,
    toggleSize,
    setVariantQuantity,
    getSelectedVariants,
    getTotalQuantity,
  } = useCheckoutStore();

  const totalQty = getTotalQuantity();
  const selectedItems = getSelectedVariants();

  // Group variants by color
  const colors = useMemo(() => {
    const map = new Map<string, { hex: string; name: string; variants: CheckoutVariant[] }>();
    for (const v of variants) {
      const existing = map.get(v.color.hex);
      if (existing) {
        existing.variants.push(v);
      } else {
        map.set(v.color.hex, { hex: v.color.hex, name: v.color.name, variants: [v] });
      }
    }
    return Array.from(map.values());
  }, [variants]);

  // Get all unique sizes
  const allSizes = useMemo(() => {
    const sizes = new Set<string>();
    for (const v of variants) sizes.add(v.size);
    return Array.from(sizes);
  }, [variants]);

  // Check if any variant is selected
  const canContinue = selectedItems.length > 0 && totalQty >= 1;

  // Check if a size is available for at least one selected color
  const isSizeAvailable = (size: string) => {
    return variants.some((v) => v.isInStock && selectedColors.has(v.color.hex) && v.size === size);
  };

  return (
    <motion.div
      custom={1}
      variants={slideVariants}
      initial="enter"
      animate="center"
      exit="exit"
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="flex h-full min-h-0 flex-col"
    >
      {/* Scrollable content */}
      <div className="min-h-0 flex-1 space-y-10 overflow-y-auto px-5 pb-8 pt-4 no-scrollbar sm:px-2">
        {/* Color Selection — Multi-select pills */}
        <div className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h3 className="silk-eyebrow">Colour</h3>
            <span className="text-xs text-muted-foreground tabular">{selectedColors.size} selected</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {colors.map((color) => {
              const isSelected = selectedColors.has(color.hex);
              const hasStock = color.variants.some((v) => v.isInStock);
              return (
                <button
                  key={color.hex}
                  onClick={() => hasStock && toggleColor(color.hex)}
                  disabled={!hasStock}
                  className={`group relative flex min-h-11 items-center gap-2 rounded-full px-4 py-2 text-sm font-normal transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 ${
                    isSelected
                      ? "bg-primary/15 text-foreground ring-1 ring-primary/40"
                      : hasStock
                        ? "silk-flat bg-card text-foreground hover:ring-1 hover:ring-primary/30"
                        : "silk-flat cursor-not-allowed bg-card/50 text-muted-foreground/40"
                  }`}>
                  <span
                    className="h-4 w-4 rounded-full border border-border"
                    style={{ backgroundColor: color.hex }}
                  />
                  {color.name}
                  {isSelected && <Check className="h-3.5 w-3.5 text-primary-ink" strokeWidth={1.5} />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Size Selection — Multi-select pills */}
        <div className="space-y-4">
          <div className="flex items-baseline justify-between">
            <h3 className="silk-eyebrow">Size</h3>
            <span className="text-xs text-muted-foreground tabular">{selectedSizes.size} selected</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {allSizes.map((size) => {
              const isSelected = selectedSizes.has(size);
              const available = isSizeAvailable(size);
              return (
                <button
                  key={size}
                  onClick={() => available && toggleSize(size)}
                  disabled={!available}
                  className={`relative flex h-11 min-w-[3.25rem] items-center justify-center rounded-full px-4 text-sm font-normal transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 ${
                    isSelected
                      ? "bg-primary/15 text-foreground ring-1 ring-primary/40"
                      : available
                        ? "silk-flat bg-card text-foreground hover:ring-1 hover:ring-primary/30"
                        : "silk-flat cursor-not-allowed bg-card/50 text-muted-foreground/40 line-through"
                  }`}
                >
                  {size}
                                  </button>
              );
            })}
          </div>
        </div>

        {/* Selected Variants with Quantity */}
        <AnimatePresence>
          {selectedItems.length > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="space-y-4 overflow-hidden"
            >
              <div className="flex items-baseline justify-between">
                <h3 className="silk-eyebrow">Quantity</h3>
                <span className="text-xs text-muted-foreground tabular">{totalQty} total</span>
              </div>

              <div className="silk-flat divide-y divide-border rounded-3xl bg-card px-4">
                {selectedItems.map((item) => {
                  const variant = variants.find((v) => v.id === item.variantId);
                  if (!variant) return null;
                  return (
                    <motion.div
                      key={item.variantId}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      className="flex items-center justify-between py-3"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="h-6 w-6 rounded-full border border-border"
                          style={{ backgroundColor: item.colorHex }}
                        />
                        <div>
                          <p className="text-sm font-normal">{item.colorName}</p>
                          <p className="text-xs text-muted-foreground">Size {item.size}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <button
                          aria-label="Decrease quantity"
                          onClick={() => setVariantQuantity(item.variantId, item.quantity - 1)}
                          className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-foreground transition-all duration-300 ease-[var(--ease-silk)] hover:bg-muted/70 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15"
                        >
                          <Minus className="h-4 w-4" strokeWidth={1.5} />
                        </button>
                        <span className="min-w-[1.5rem] text-center text-sm font-medium tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          aria-label="Increase quantity"
                          onClick={() => setVariantQuantity(item.variantId, item.quantity + 1)}
                          disabled={item.quantity >= variant.stockQuantity}
                          className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-foreground transition-all duration-300 ease-[var(--ease-silk)] hover:bg-muted/70 active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 disabled:opacity-30"
                        >
                          <Plus className="h-4 w-4" strokeWidth={1.5} />
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Empty state hint */}
        {selectedItems.length === 0 && (
          <div className="flex flex-col items-center justify-center py-6 text-center">
            <p className="silk-display text-2xl text-foreground">Choose your colour and size</p>
            <p className="mt-1 text-sm text-muted-foreground">Pick at least one of each to continue.</p>
          </div>
        )}
      </div>

      {/* Pinned footer */}
      <div className="silk-bar shrink-0 border-t border-border px-5 pb-[calc(max(env(safe-area-inset-bottom),var(--tg-safe-area-bottom,0px))+0.75rem)] pt-3 sm:px-6">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-sm text-muted-foreground tabular">{totalQty} item{totalQty !== 1 ? "s" : ""}</span>
        </div>
        <InkCta onClick={onContinue} disabled={!canContinue}>
          Continue
        </InkCta>
      </div>
    </motion.div>
  );
}
