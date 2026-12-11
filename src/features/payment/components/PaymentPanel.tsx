// src/features/payment/components/PaymentPanel.tsx
//
// Whole payment step for one order, shared by checkout and the order sheet. The form is driven by
// the selected method (contract §17.1): reference / URL input, payer-account input, optional
// screenshot, and the merchant account(s) to pay into.
//   create attempt → verify (one synchronous call, the answer is final) → verified | failed | rejected | pending_review
//   pending_review keeps the same attempt: "Check again" calls verify on it again. failed / rejected start a new attempt.
// While the request runs a full-screen overlay blocks the whole app (PaymentVerifyingOverlay).
// Each stage is remembered, so a network failure resumes instead of creating a second attempt;
// after a failed/rejected verification the next submit starts a fresh attempt (new idempotency key).

"use client";
import { Tip } from "@/components/ui/tip";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, ImageUp, Landmark, Loader2, RotateCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { appToast as toast } from "@/lib/toaster";
import { uploadAsset } from "@/shared/api/assets";
import { cn } from "@/lib/utils";
import { payerAccountOf, shapeOf, validateForm, type FormErrors, type FormShape } from "../validation";
import { needsNewAttempt, retryAfterOf, VERIFY_COOLDOWN_S, needsVerify, openAttemptOf, paymentApi, type PaymentAttempt, type PaymentMethod } from "../api";
import { PaymentVerifyingOverlay, type OverlayAction, type OverlayResult, type VerifyStep } from "./PaymentVerifyingOverlay";
import { formatPrice } from "@/lib/format";

const label = (k: string) => k.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
const MAX_RECEIPT_BYTES = 10 * 1024 * 1024;

export type PaymentOutcome = "verified" | "pending_review";

interface Props {
  orderId: string;
  orderNumber: string;
  /** Display string for the amount due, e.g. "Br 440.00". */
  amountLabel: string;
  /** Called when the payment was verified, or accepted for manual review. */
  onDone: (outcome: PaymentOutcome) => void;
  /** True from submit until the buyer dismisses the result (lets a host sheet refuse to close). */
  onBusyChange?: (busy: boolean) => void;
  /** Success button: closes the host sheet. */
  onFinish?: (outcome: PaymentOutcome) => void;
  /** Extra buttons on a failed result, e.g. "Pay later" / "Cancel order". */
  failureActions?: OverlayAction[];
}

function Copyable({
  value,
  copyValue = value,
  name,
}: {
  value: string;
  copyValue?: string;
  name: string;
}) {
  return (
    <span className="flex items-center gap-1 font-mono font-bold text-lg">
      {value}
      <button
        type="button"
        aria-label={`Copy ${name}`}
        onClick={() => navigator.clipboard?.writeText(copyValue).then(() => toast.success(`${copyValue} Copied`))}
        className="grid h-8 w-8 place-items-center rounded-full hover:bg-emerald/30"
      >
        <Copy className="h-3.5 w-3.5" />
      </button>
    </span>
  );
}

export function PaymentPanel({ orderId, orderNumber, amountLabel, onDone, onBusyChange, onFinish, failureActions = [] }: Props) {
  const methodsQ = useQuery({
    queryKey: ["payment-methods", orderId],
    queryFn: () => paymentApi.methods(orderId),
    staleTime: 5 * 60_000,
  });
  const qc = useQueryClient();
  // An attempt left waiting on a verify call (pending_review, or the app closed before verify ran): offer to resume it.
  const attemptsQ = useQuery({
    queryKey: ["payment-attempts", orderId],
    queryFn: () => paymentApi.attempts(orderId),
    staleTime: 0,
  });
  const [skipOpen, setSkipOpen] = useState(false);
  // Verify is rate-limited (one check per attempt every 30 s): count down instead of letting people hit a 429.
  const [coolUntil, setCoolUntil] = useState(0);
  const [clock, setClock] = useState(() => Date.now());
  const coolRef = useRef(0);
  const startCooldown = (sec: number) => { coolRef.current = Date.now() + sec * 1000; setCoolUntil(coolRef.current); setClock(Date.now()); };
  useEffect(() => {
    if (coolUntil <= Date.now()) return;
    const t = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(t);
  }, [coolUntil]);
  const waitSec = Math.max(0, Math.ceil((coolUntil - clock) / 1000));
  const openAttempt = skipOpen ? undefined : openAttemptOf(attemptsQ.data);
  const [methodId, setMethodId] = useState("");
  const [manual, setManual] = useState(false); // "my bank isn't listed": receipt screenshot, checked by staff
  const [identifier, setIdentifier] = useState("");
  const [account, setAccount] = useState("");
  const [touched, setTouched] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [pct, setPct] = useState(0);
  const [step, setStep] = useState("");
  const [failure, setFailure] = useState<string | null>(null);
  const [result, setResult] = useState<OverlayResult | null>(null);
  const [formOpen, setFormOpen] = useState(false); // the verification modal
  const [autoCod, setAutoCod] = useState(false);

  const progress = useRef<{ sig: string; key: string; attempt: PaymentAttempt | null }>({ sig: "", key: "", attempt: null });

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const all = methodsQ.data ?? [];
  const cod = all.find((m) => m.kind === "cash_on_delivery");
  const payable = all.filter((m) => m.kind !== "cash_on_delivery");
  // Receipt-only fallback for a bank we have no form for: prefer a method that needs no account number.
  const manualMethod =
    payable.find((m) => m.kind === "other" && m.supportsScreenshot && !m.requiresAccountNumber) ??
    payable.find((m) => m.supportsScreenshot && !m.requiresAccountNumber) ??
    payable.find((m) => m.supportsScreenshot);
  const method: PaymentMethod | undefined = manual ? manualMethod : all.find((m) => m.id === methodId);
  const shape: FormShape | null = !method ? null : manual
    ? { reference: null, account: manualMethod?.requiresAccountNumber ? shapeOf(manualMethod).account : null, suffixLength: shapeOf(manualMethod!).suffixLength, screenshot: true, screenshotRequired: true }
    : shapeOf(method);
  const takesScreenshot = !!shape?.screenshot;
  const errors: FormErrors = shape ? validateForm(shape, { reference: identifier, account, hasFile: !!file }) : {};
  const ready = !!method && Object.keys(errors).length === 0;
  const needsForm = !!method && method.kind !== "cash_on_delivery";

  const resetForm = () => { setMethodId(""); setManual(false); setIdentifier(""); setAccount(""); setTouched(false); setFile(null); setPreview(null); };
  const openForm = () => {
    setFailure(null);
    setTouched(false);
    if (!methodId && !manual && payable.length === 1) setMethodId(payable[0]!.id);
    setFormOpen(true);
  };

  const showFailure = (title: string, message: string) =>
    setResult({
      kind: "failed",
      title,
      message,
      actions: [{ label: "Try again", onClick: () => { setResult(null); if (needsForm) setFormOpen(true); } }, ...failureActions.map((a) => ({ ...a, variant: a.variant ?? ("secondary" as const) }))],
    });

  /** One synchronous verify call when the attempt still needs it; the response is final. */
  const verifyIfNeeded = async (a: PaymentAttempt): Promise<PaymentAttempt> => {
    if (!needsVerify(a.status)) return a;
    setStep("Verifying payment…");
    return paymentApi.verify(a.id);
  };

  const pay = useMutation({
    // `resume`: verify an attempt that already exists (Check again / left-over attempt) instead of creating a new one.
    mutationFn: async (resume?: PaymentAttempt): Promise<PaymentAttempt> => {
      if (resume) {
        const v = await verifyIfNeeded(resume);
        progress.current = { sig: "", key: "", attempt: v.status === "pending_review" ? v : null };
        return v;
      }
      if (!method) throw new Error("Choose a payment method");
      const ident = identifier.trim();
      const sig = `${method.id}|${ident}|${account.trim()}|${file?.name ?? ""}|${file?.size ?? 0}`;
      const payer = shape?.account ? payerAccountOf(shape, account) : undefined;
      if (progress.current.sig !== sig) progress.current = { sig, key: crypto.randomUUID(), attempt: null };
      const p = progress.current;

      if (!p.attempt) {
        let receiptAssetId: string | undefined;
        if (takesScreenshot && file) {
          setStep("Uploading screenshot…");
          receiptAssetId = (await uploadAsset(file, "payment_receipt", setPct)).id;
        }
        setStep("Creating payment…");
        // 201 (new) and 200 (same idempotency key replayed) are the same success.
        p.attempt = await paymentApi.createAttempt({
          orderId,
          methodId: method.id,
          idempotencyKey: p.key,
          receiptIdentifier: ident || undefined,
          payerAccount: payer,
          receiptAssetId,
        });
      }
      // Created attempts are initiated / receipt_submitted: verify now. A replayed attempt that is already final is not re-verified.
      p.attempt = await verifyIfNeeded(p.attempt);
      return p.attempt;
    },
    onSuccess: (a) => {
      void qc.invalidateQueries({ queryKey: ["payment-attempts", orderId] });
      if (a.status === "verified" || a.status === "pending_review") {
        const o: PaymentOutcome = a.status === "verified" ? "verified" : "pending_review";
        setFailure(null);
        if (o === "pending_review") startCooldown(VERIFY_COOLDOWN_S);
        onDone(o);
        setResult({
          kind: o,
          title: o === "verified" ? "Order Placed" : "Payment in review",
          message:
            o === "verified"
              ? `Order ${orderNumber} is confirmed and on its way to production.`
              : a.verificationMessage || (manual ? `Your receipt for order ${orderNumber} is with our team. Manual checks take longer than automatic ones — we'll update your order once it's confirmed.` : `We couldn't confirm your payment for order ${orderNumber} just yet. Check again in a little while.`),
          actions:
            o === "verified"
              ? [{ label: "Track Order", onClick: () => { setResult(null); onFinish?.(o); } }]
              : [
                  // Same attempt, verified again (contract: pending_review can be re-verified later).
                  { label: "Check again", onClick: () => { setResult(null); if (coolRef.current <= Date.now()) pay.mutate(a); } },
                  { label: "Close", variant: "secondary", onClick: () => { setResult(null); onFinish?.(o); } },
                ],
        });
        return;
      }
      // failed / rejected (or anything unexpected): show why; the next submit is a brand-new attempt.
      progress.current = { sig: "", key: "", attempt: null };
      const rejected = a.status === "rejected";
      const why =
        a.verificationMessage ||
        (rejected
          ? "The bank has no record of this receipt, or it was already used."
          : needsNewAttempt(a.status)
            ? "The receipt doesn't match this order (amount, receiving account or age). Check it and try again."
            : "We couldn't verify this payment. Check the details and try again.");
      setFailure(why);
      showFailure(rejected ? "Receipt not accepted" : "Payment not verified", why);
    },
    onError: (e: Error) => {
      setPct(0);
      // 429: not a failed payment, just too soon to check again. Wait out the cooldown on the attempt card.
      const wait = retryAfterOf(e);
      if (wait) {
        setFailure(null);
        setResult(null);
        startCooldown(wait);
        toast.message(`Checked just now. You can check again in ${wait}s.`);
        return;
      }
      // 409 payment_error: the order is no longer payable (its invoice expired and the sweep cancelled it).
      const unpayable = (e as { status?: number }).status === 409;
      const msg = unpayable ? "This invoice has expired, so the order can no longer be paid. Please place a new order." : e.message;
      setFailure(msg || "Payment not submitted");
      showFailure(unpayable ? "Invoice expired" : "Payment failed", msg || "Your payment wasn't submitted. Please try again.");
    },
    onSettled: () => setStep(""),
  });

  const hasShot = takesScreenshot && !!file;
  const cur = step.startsWith("Uploading") ? 0 : step.startsWith("Creating") ? 1 : 2;
  const steps: VerifyStep[] = [
    ...(hasShot ? [{ label: "Uploading receipt", key: 0 }] : []),
    { label: "Submitting payment", key: 1 },
    { label: "Verifying with the bank", key: 2 },
  ].map((x) => ({ label: x.label, state: x.key < cur ? "done" : x.key === cur ? "active" : "todo" }));

  // Cash on delivery has no form: once its method is selected, confirm straight away.
  useEffect(() => {
    if (autoCod && cod && method?.id === cod.id) { setAutoCod(false); pay.mutate(undefined); }
  });

  const busy = pay.isPending || !!result;
  useEffect(() => { onBusyChange?.(busy); }, [busy, onBusyChange]);
  const overlay = busy ? (
    <PaymentVerifyingOverlay inline result={result} steps={steps} progress={step.startsWith("Uploading") ? pct : null} />
  ) : null;

  if (methodsQ.isLoading) {
    return <div className="flex justify-center py-12"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;
  }
  if (methodsQ.error) {
    return (
      <div className="space-y-3 py-8 text-center">
        <p className="text-sm text-destructive">{methodsQ.error.message}</p>
        <Button variant="outline" size="sm" className="rounded-full" onClick={() => methodsQ.refetch()}>
          <RotateCw className="mr-1.5 h-3.5 w-3.5" /> Try again
        </Button>
      </div>
    );
  }
  if (!methodsQ.data?.length) {
    return <p className="py-10 text-center text-sm text-muted-foreground">No payment methods are available for this order yet.</p>;
  }

  const inputCls = "mt-1.5 h-12 w-full rounded-2xl border bg-background px-4 text-sm font-normal outline-none transition-all duration-300 focus:border-primary/50 focus-visible:ring-4 focus-visible:ring-ring/30";
  const bankOf = (m: PaymentMethod) => m.display.bank_name || m.name;
  // Every account the buyer can pay into, across all methods. One is enough: they may send from any bank.
  const seen = new Set<string>();
  const targets = payable.flatMap((m) =>
    m.merchantAccounts
      .filter((a) => a.accountNumber || a.accountName || a.shortCode)
      .map((a) => ({ m, a }))
      .filter(({ m: mm, a }) => { const k = `${mm.id}|${a.accountNumber}|${a.shortCode}|${a.accountName}`; if (seen.has(k)) return false; seen.add(k); return true; }),
  );

  const submit = () => {
    setTouched(true);
    if (!ready) return;
    setFailure(null);
    setFormOpen(false);
    pay.mutate(undefined);
  };
  const payCash = () => { if (!cod) return; setManual(false); setMethodId(cod.id); setFailure(null); setAutoCod(true); };
  const err = (k: keyof FormErrors) => (touched ? errors[k] : undefined);
  const fieldCls = (k: keyof FormErrors) => cn(inputCls, err(k) ? "border-destructive/70" : "border-border");

  const methodTile = (m: PaymentMethod) => (
    <button
      key={m.id}
      type="button"
      onClick={() => { setMethodId(m.id); setManual(false); setTouched(false); setFailure(null); }}
      className="flex min-h-[84px] flex-col items-center justify-between gap-2 rounded-2xl border border-border bg-background p-3 text-center transition-all active:scale-[0.98] hover:bg-muted/60"
    >
      {m.logoUrl ? (
        <img src={m.logoUrl} alt="" className="h-12 w-12 shrink-0 rounded-lg object-contain" loading="lazy" />
      ) : (
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground"><Landmark className="h-4 w-4" /></span>
      )}
      <span className="line-clamp-2 text-[12px] font-medium leading-tight">{m.name}</span>
    </button>
  );

  return (
    <div className="space-y-6 pb-2">
      {overlay}

      {/* Amount */}
      <div className="animate-silk-rise py-2 text-center">
        <p className="silk-eyebrow">Amount due</p>
        <p className="mt-2 text-3xl font-medium tracking-tight tabular">{amountLabel}</p>
        <p className="mt-1.5 text-xs text-muted-foreground tabular">Order {orderNumber}</p>
      </div>

      {/* An attempt that still needs a verify call: resume it instead of paying twice. */}
      {openAttempt && !busy && (
        <div className="animate-silk-rise space-y-3 rounded-3xl bg-muted p-4">
          <div>
            <p className="text-sm font-medium">{openAttempt.status === "pending_review" ? "We're checking your payment" : "Your payment was submitted"}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {openAttempt.verificationMessage ||
                (openAttempt.status === "pending_review"
                  ? "It hasn't been confirmed yet. You can check again any time."
                  : "It hasn't been verified yet.")}
            </p>
          </div>
          <Button size="lg" className="h-12 w-full bg-foreground text-[15px] text-background [background-image:none] hover:bg-foreground/90" disabled={waitSec > 0} onClick={() => pay.mutate(openAttempt)}>
            {waitSec > 0 ? `Check again in ${waitSec}s` : openAttempt.status === "pending_review" ? "Check again" : "Verify now"}
          </Button>
          <button type="button" onClick={() => setSkipOpen(true)} className="block w-full min-h-9 text-center text-xs text-muted-foreground hover:text-foreground">
            Submit a different receipt
          </button>
        </div>
      )}

      {/* While a submitted payment is waiting on a check, the bank list stays hidden until "Submit a different receipt". */}
      {!openAttempt && (
        <>
      {/* 1. Where to send the money: every merchant account, with its bank. */}
      <section className="space-y-3">
        <div>
          <h3 className="silk-eyebrow">Transfer exactly <b className="text-[12px] text-emerald/90">{amountLabel}</b> to one of these accounts</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">You can send it from any bank or mobile money app — you don't need an account with the bank below.</p>
        </div>
        {targets.length > 0 ? (
          <ul className="space-y-2.5">
            {targets.map(({ m, a }, i) => (
              <li key={i} className="space-y-2 rounded-3xl bg-muted p-3">
                <div className="flex items-center gap-2.5">
                  {m.logoUrl ? (
                    <img src={m.logoUrl} alt="" className="h-10 w-10 shrink-0 rounded-lg object-contain" loading="lazy" />
                  ) : (
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-background text-muted-foreground"><Landmark className="h-4 w-4" /></span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium leading-tight">{bankOf(m)}</p>
                    {(a.accountName || a.accountType) && (
                      <p className="truncate text-xs text-muted-foreground">{a.accountName}{a.accountType ? ` · ${a.accountType}` : ""}</p>
                    )}
                  </div>
                </div>
                {a.accountNumber && (
                  <div className="flex items-center justify-between rounded-2xl bg-emerald/10 px-4 py-1.5">
                    <span className="text-xs text-muted-foreground">Account</span>
                    <Copyable value={a.accountNumber} name="account number" />
                  </div>
                )}
                {a.shortCode && (
                  <div className="flex items-center justify-between rounded-2xl bg-background/70 px-4 py-1.5">
                    <span className="text-xs text-muted-foreground">Code</span>
                    <Copyable value={a.shortCode} name="short code" />
                  </div>
                )}
                {m.instructions && <p className="px-1 text-[11px] leading-relaxed text-muted-foreground">{m.instructions}</p>}
              </li>
            ))}
          </ul>
        ) : payable.length > 0 ? (
          <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">Payment details for this order aren't available yet. Please try again shortly.</p>
        ) : null}
        {amountLabel && (
          <div className="flex items-center justify-between rounded-2xl bg-background/70 px-4 py-1.5 text-sm">
            <span className="text-xs text-muted-foreground">Amount</span>
            <Copyable value={formatPrice(amountLabel, undefined, true)} name="amount" />
          </div>
        )}
      </section>

      {failure && !result && <p role="alert" className="rounded-2xl bg-destructive/10 px-3 py-2 text-xs text-destructive">{failure}</p>}

      {/* 2. Verify: opens the modal where the buyer says which bank they paid from. */}
      {payable.length > 0 && (
        <div className="sticky bottom-0 z-20 -mx-5 space-y-2 bg-gradient-to-t from-background from-75% to-transparent px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-6">
          <Button size="lg" className="h-14 w-full bg-foreground text-[15px] text-background [background-image:none] hover:bg-foreground/90" disabled={pay.isPending} onClick={openForm}>
            Verify payment
          </Button>
          <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
            Finish transferring the exact amount first, then tap Verify and tell us which bank you paid from.
          </p>
        </div>
      )}
      {cod && (
        <Button size="lg" variant="outline" className="h-12 w-full rounded-full" disabled={pay.isPending} onClick={payCash}>
          Confirm cash on delivery
        </Button>
      )}

        </>
      )}

      {/* Verification modal: pick the bank you paid from, then fill only that method's fields. */}
      {formOpen && !busy && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Verify your payment"
          className="fixed inset-0 z-[400] flex touch-none items-end justify-center bg-background/80 p-4 backdrop-blur-md sm:items-center"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="max-h-[88dvh] w-full max-w-sm touch-auto space-y-4 overflow-y-auto overscroll-contain rounded-3xl border border-border bg-card p-6 shadow-[var(--shadow-silk-lg)] animate-silk-rise">
            <div>
              <h3 className="silk-display text-[28px] font-normal leading-tight tracking-tight">Verify your payment</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">Order {orderNumber} · {amountLabel}</p>
            </div>

            {!method ? (
              <>
                <p className="text-sm font-medium">Which bank or mobile money did you pay from?</p>
                <div className="grid grid-cols-2 gap-2.5">{payable.map(methodTile)}</div>
                {manualMethod && (
                  <button
                    type="button"
                    onClick={() => { setManual(true); setMethodId(""); setTouched(false); }}
                    className="w-full rounded-2xl border border-dashed border-border px-4 py-3 text-center text-sm text-muted-foreground transition-colors hover:bg-muted/40"
                  >
                    My bank isn't listed
                  </button>
                )}
              </>
            ) : (
              <>
                <div className="flex items-center gap-2.5 rounded-2xl bg-muted p-2.5">
                  {!manual && method.logoUrl ? (
                    <img src={method.logoUrl} alt="" className="h-10 w-10 shrink-0 rounded-lg object-contain" />
                  ) : (
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-background text-muted-foreground"><Landmark className="h-4 w-4" /></span>
                  )}
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{manual ? "Another bank" : method.name}</span>
                  {(payable.length > 1 || manual) && (
                    <button type="button" onClick={resetForm} className="shrink-0 rounded-full px-2.5 min-h-9 text-xs font-medium text-gold hover:bg-background">Change</button>
                  )}
                </div>

                {manual && (
                  <p className="rounded-2xl bg-muted/60 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
                    Upload a clear image of your receipt. Our team will check it by hand, which can take longer than the automatic verification.
                  </p>
                )}

                {shape?.reference && (
                  <label className="block text-xs font-medium text-muted-foreground">
                    {shape.reference === "url" ? (method.receiptLabel || "Receipt link") : method.receiptLabel}
                    <input
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      maxLength={500}
                      inputMode={shape.reference === "url" ? "url" : "text"}
                      autoCapitalize={shape.reference === "url" ? "none" : "characters"}
                      autoCorrect="off"
                      spellCheck={false}
                      aria-invalid={!!err("reference")}
                      placeholder={method.receiptPlaceholder}
                      className={fieldCls("reference")}
                    />
                    {err("reference") ? <span role="alert" className="mt-1 block text-[11px] font-normal text-destructive">{err("reference")}</span>
                      : method.receiptHelpText ? <span className="mt-1 block text-[11px] font-normal">{method.receiptHelpText}</span> : null}
                  </label>
                )}

                {shape?.account && (
                  <label className="block text-xs font-medium text-muted-foreground">
                    {shape.account === "phone" ? (method.accountLabel && /phone|mobile/i.test(method.accountLabel) ? method.accountLabel : "Phone number you paid from") : method.accountLabel}
                    <input
                      value={account}
                      onChange={(e) => setAccount(e.target.value.replace(/[^\d+\s\-]/g, ""))}
                      maxLength={shape.account === "phone" ? 18 : shape.suffixLength}
                      inputMode={shape.account === "phone" ? "tel" : "numeric"}
                      autoComplete={shape.account === "phone" ? "tel" : "off"}
                      aria-invalid={!!err("account")}
                      placeholder={shape.account === "phone" ? "0911 234 567" : "•".repeat(shape.suffixLength)}
                      className={fieldCls("account")}
                    />
                    {err("account") ? <span role="alert" className="mt-1 block text-[11px] font-normal text-destructive">{err("account")}</span>
                      : shape.account === "suffix" ? <span className="mt-1 block text-[11px] font-normal">{shape.suffixLength} digits, as this bank requires</span> : null}
                  </label>
                )}

                {takesScreenshot && (
                  preview ? (
                    <div className="flex items-center gap-3 rounded-2xl bg-muted/50 p-2">
                      <img src={preview} alt="Receipt preview" className="h-14 w-14 rounded-lg object-cover" />
                      <span className="min-w-0 flex-1 truncate text-xs">{file?.name}</span>
                      <button type="button" aria-label="Remove screenshot" onClick={() => { setFile(null); setPreview(null); }} className="grid h-8 w-8 place-items-center rounded-full hover:bg-background">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div>
                      <label className={cn("flex h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed text-sm font-normal text-muted-foreground hover:bg-muted/40", err("screenshot") ? "border-destructive/70" : "border-border")}>
                        <ImageUp className="h-4 w-4" />
                        {shape?.screenshotRequired ? "Upload receipt image" : "Attach screenshot (optional)"}
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = "";
                            if (!f) return;
                            if (!f.type.startsWith("image/")) return void toast.error("Please choose an image");
                            if (f.size > MAX_RECEIPT_BYTES) return void toast.error("Image must be under 10 MB");
                            setFile(f);
                            setPreview(URL.createObjectURL(f));
                          }}
                        />
                      </label>
                      {err("screenshot") && <span role="alert" className="mt-1 block text-[11px] text-destructive">{err("screenshot")}</span>}
                    </div>
                  )
                )}
              </>
            )}

            <div className="space-y-2 pt-1 text-center">
              {method && (
                <Button size="lg" className="h-14 w-full bg-foreground text-[15px] text-background [background-image:none] hover:bg-foreground/90" onClick={submit}>
                  {manual ? "Send for review" : "Verify payment"}
                </Button>
              )}
              <button type="button" onClick={() => setFormOpen(false)} className="px-3 py-1 text-xs text-muted-foreground hover:text-foreground">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
