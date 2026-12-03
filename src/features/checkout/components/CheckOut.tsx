// src/features/checkout/components/CheckOut.tsx — v5


import { safeBack } from "@/shared/lib/navigation";
import { useShowWebBack } from "@/shared/hooks/use-telegram";
import { Tip } from "@/components/ui/tip";
import { useEffect, useCallback, useMemo } from "react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, X } from "lucide-react";
import { useCheckoutStore } from "../store";
import { StepVariantQuantity } from "./StepVariantQuantity";
import { StepShipping } from "./StepShipping";
import { StepReview } from "./StepReview";
import { StepPayment } from "./StepPayment";
import type { CheckoutStep } from "../types";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { StageBand } from "@/shared/components/StageBand";


const ALL_STEPS: { id: CheckoutStep; label: string }[] = [
  { id: "variants", label: "Variants" },
  { id: "shipping", label: "Shipping" },
  { id: "review", label: "Review" },
  { id: "payment", label: "Payment" },
];

interface CheckOutProps {
  /**
   * Override mockup URLs for the review carousel.
   * Falls back to store.mockupUrls when absent (reorder flow uses CDN URLs).
   */
  mockupUrls?: string[];
}

export function CheckOut({ mockupUrls: mockupUrlsProp }: CheckOutProps) {
  const {
    isOpen,
    step,
    direction,
    productName,
    variants,
    mockupUrl,
    mockupUrls: storeMockupUrls,
    // `origin` is read defensively — if store.ts hasn't been updated with
    // it yet, this simply falls back to the existing Studio-only behavior.
    origin,
    goBack,
    goForward,
  } = useCheckoutStore();
    const navigate = useNavigate();
  const router = useRouter();
  const showWebBack = useShowWebBack();

  const isCartOrigin = origin === "cart";


  // Cart-initiated checkout skips variant selection — it's already resolved
  // per line in the cart itself.
  const STEPS = useMemo(
    () => (isCartOrigin ? ALL_STEPS.filter((s) => s.id !== "variants") : ALL_STEPS),
    [isCartOrigin],
  );

  // Prefer prop (live captures from studio), fall back to store CDN URLs (reorder)
  const resolvedMockupUrls =
    mockupUrlsProp && mockupUrlsProp.length > 0 ? mockupUrlsProp : storeMockupUrls;

  const firstStepId = STEPS[0]?.id;
  const isFirstStep = step === firstStepId;

  /** Leave the checkout page (the app shell clears the draft when the route changes). */
  const leave = useCallback(() => {
    safeBack(router, "/marketplace");
  }, [router, navigate]);

  // Escape, the in-page back arrow and Telegram's Back button all step back, or leave from the first step.
  // On the payment step the order already exists, so back is ignored (use the page's own buttons).
  const stepBack = useCallback(() => {
    // Payment step (the order already exists, it stays payable from Orders) and the first step both leave the checkout
    // page, back to the page it was started from (product page / cart / studio).
    if (step === "payment" || isFirstStep) leave();
    else goBack();
  }, [step, isFirstStep, leave, goBack]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && isOpen) stepBack(); };
    window.addEventListener("keydown", key);
    window.addEventListener("checkout:request-back", stepBack);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("checkout:request-back", stepBack);
    };
  }, [isOpen, stepBack]);

  const handleClose = leave;

  const currentStepIdx = STEPS.findIndex((s) => s.id === step);

  if (!isOpen) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-40 flex flex-col bg-background md:pt-20"
    >
      <PageHeader
        title="Checkout"
        backFallback="/marketplace"
        className="[&>div]:!h-14"
        onBack={step === "payment" ? handleClose : stepBack}
      />
      <StageBand
        className="[&>div]:!pb-3 [&>div]:!pt-2 md:[&>div]:!pt-4"
        inner="max-w-[600px]"
        eyebrow={
          <>
            Step {currentStepIdx + 1} of {STEPS.length}
            {productName ? <span className="normal-case tracking-normal"> · {productName}</span> : null}
          </>
        }
        title={STEPS[currentStepIdx]?.label}
        right={
          showWebBack ? <button
            onClick={step === "payment" ? handleClose : stepBack}
            aria-label={isFirstStep ? "Close" : "Go back"}
            className="hidden h-11 w-11 place-items-center rounded-full bg-muted text-foreground transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/30 md:grid"
          >
            {isFirstStep || step === "payment" ? <X className="h-[18px] w-[18px]" strokeWidth={1.5} /> : <ChevronLeft className="h-[18px] w-[18px]" strokeWidth={1.5} />}
          </button> : undefined
        }
      />

      {/* Stepper — thin single-colour segmented line */}
      <div
        className="mx-auto flex w-full max-w-[600px] items-center gap-1 px-5 pb-3 pt-3 sm:px-8"
        role="progressbar"
        aria-label={`Step ${currentStepIdx + 1} of ${STEPS.length}: ${STEPS[currentStepIdx]?.label ?? ""}`}
        aria-valuemin={1}
        aria-valuemax={STEPS.length}
        aria-valuenow={currentStepIdx + 1}
      >
        {STEPS.map((s, i) => (
          <Tip key={s.id} label={`Step ${i + 1}: ${s.label}`} className="flex-1"><div className="w-full">
            <div className={cn("h-px rounded-full transition-all duration-500 ease-[var(--ease-silk)]", i <= currentStepIdx ? "h-[2px] bg-primary" : "bg-border")} />
          </div></Tip>
        ))}
      </div>

      {/* Step content */}
      <div className="min-h-0 flex-1 overflow-hidden">
        <div className="mx-auto h-full max-w-[600px] px-0 sm:px-6">
          <AnimatePresence mode="wait" custom={direction}>
            {step === "variants" && !isCartOrigin && (
              <motion.div
                key="variants"
                custom={direction}
                initial={{ x: direction > 0 ? 24 : -24, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: direction > 0 ? -24 : 24, opacity: 0 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="flex h-full flex-col"
              >
                <StepVariantQuantity variants={variants} onContinue={goForward} />
              </motion.div>
            )}

            {step === "shipping" && (
              <motion.div
                key="shipping"
                custom={direction}
                initial={{ x: direction > 0 ? 24 : -24, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: direction > 0 ? -24 : 24, opacity: 0 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="flex h-full flex-col"
              >
                <StepShipping onContinue={goForward} />
              </motion.div>
            )}

            {step === "review" && (
              <motion.div
                key="review"
                custom={direction}
                initial={{ x: direction > 0 ? 24 : -24, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: direction > 0 ? -24 : 24, opacity: 0 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="flex h-full flex-col"
              >
                <StepReview
                  mockupUrl={mockupUrl}
                  mockupUrls={resolvedMockupUrls}
                  onContinue={goForward}
                />
              </motion.div>
            )}

            {step === "payment" && (
              <motion.div
                key="payment"
                custom={direction}
                initial={{ x: direction > 0 ? 24 : -24, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: direction > 0 ? -24 : 24, opacity: 0 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="flex h-full flex-col"
              >
                <StepPayment />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}