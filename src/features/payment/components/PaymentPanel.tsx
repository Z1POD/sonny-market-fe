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
import { ChevronDown, Copy, ImageUp, Landmark, Loader2, RotateCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { appToast as toast } from "@/lib/toaster";
import { uploadAsset } from "@/shared/api/assets";
import { cn } from "@/lib/utils";
import { needsNewAttempt, needsVerify, openAttemptOf, paymentApi, type PaymentAttempt, type PaymentMethod } from "../api";
import { PaymentVerifyingOverlay, type OverlayAction, type OverlayResult, type VerifyStep } from "./PaymentVerifyingOverlay";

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
    <span className="flex items-center gap-1 font-mono">
      {value}
      <button
        type="button"
        aria-label={`Copy ${name}`}
        onClick={() => navigator.clipboard?.writeText(copyValue).then(() => toast.success("Copied"))}
        className="grid h-8 w-8 place-items-center rounded-full hover:bg-background"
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
  const openAttempt = skipOpen ? undefined : openAttemptOf(attemptsQ.data);
  const [methodId, setMethodId] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [account, setAccount] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [pct, setPct] = useState(0);
  const [step, setStep] = useState("");
  const [failure, setFailure] = useState<string | null>(null);
  const [result, setResult] = useState<OverlayResult | null>(null);
  const [formOpen, setFormOpen] = useState(false); // the reference / receipt modal
  const [detailsOpen, setDetailsOpen] = useState(false);


  

  const progress = useRef<{ sig: string; key: string; attempt: PaymentAttempt | null }>({ sig: "", key: "", attempt: null });

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => {
    if (!methodId && methodsQ.data?.length === 1) setMethodId(methodsQ.data[0]!.id);
  }, [methodsQ.data, methodId]);
  useEffect(() => {
    setDetailsOpen(false);
  }, [methodId]);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => {
    if (!methodId && methodsQ.data?.length === 1) setMethodId(methodsQ.data[0]!.id);
  }, [methodsQ.data, methodId]);

  const method: PaymentMethod | undefined = methodsQ.data?.find((m) => m.id === methodId);
  const takesReference = !!method && (method.supportsTransactionId || method.supportsUrl);
  const takesScreenshot = !!method && method.supportsScreenshot;
  // A method that collects proof needs the reference, or a screenshot when it accepts one.
  const hasProof = !takesReference && !takesScreenshot ? true : identifier.trim().length > 0 || (takesScreenshot && !!file);
  const needsForm = !!method && (takesReference || takesScreenshot || method.requiresAccountNumber);
  const ready = !!method && hasProof && (!method.requiresAccountNumber || account.trim().length > 0);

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
          payerAccount: method.requiresAccountNumber ? account.trim() : undefined,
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
        onDone(o);
        setResult({
          kind: o,
          title: o === "verified" ? "Payment successful" : "Payment in review",
          message:
            o === "verified"
              ? `Order ${orderNumber} is confirmed and on its way to the printer.`
              : a.verificationMessage || `We couldn't confirm your payment for order ${orderNumber} just yet. Check again in a little while.`,
          actions:
            o === "verified"
              ? [{ label: "Continue", onClick: () => { setResult(null); onFinish?.(o); } }]
              : [
                  // Same attempt, verified again (contract: pending_review can be re-verified later).
                  { label: "Check again", onClick: () => { setResult(null); pay.mutate(a); } },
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
      setFailure(e.message || "Payment not submitted");
      showFailure("Payment failed", e.message || "Your payment wasn't submitted. Please try again.");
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

  const inputCls = "mt-1.5 h-12 w-full rounded-2xl border border-border bg-background px-4 text-sm font-normal outline-none transition-all duration-300 focus:border-primary/50 focus-visible:ring-4 focus-visible:ring-ring/30";
  const hoursOf = (m: PaymentMethod) =>
    m.estimatedProcessingHours != null && m.estimatedProcessingHours > 0
      ? `Usually confirmed within ${m.estimatedProcessingHours} ${m.estimatedProcessingHours === 1 ? "minute" : "minutes"}`
      : null;

  const submit = () => { setFailure(null); setFormOpen(false); pay.mutate(undefined); };
  // Methods that collect proof open the form modal first; the rest confirm straight away.
  const onVerifyClick = () => { setFailure(null); if (needsForm) setFormOpen(true); else submit(); };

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
                  ? "The bank couldn't confirm it yet. You can check again any time."
                  : "It hasn't been verified yet.")}
            </p>
          </div>
          <Button size="lg" className="h-12 w-full bg-foreground text-[15px] text-background [background-image:none] hover:bg-foreground/90" onClick={() => pay.mutate(openAttempt)}>
            {openAttempt.status === "pending_review" ? "Check again" : "Verify now"}
          </Button>
          <button type="button" onClick={() => setSkipOpen(true)} className="block w-full min-h-9 text-center text-xs text-muted-foreground hover:text-foreground">
            Submit a different receipt
          </button>
        </div>
      )}

      {/* Methods: a grid of cards; the chosen one grows to full width and carries its own details + action. */}
      <section>
        <h3 className="silk-eyebrow mb-3">{methodId ? "Paying with" : "Pay with"}</h3>
        <div role="radiogroup" aria-label="Pay with" className="grid grid-cols-2 gap-2.5 lg:grid-cols-6">
          {methodsQ.data.filter((m) => !methodId || m.id === methodId).map((m) => {
            const active = methodId === m.id;
            const payTo = m.merchantAccounts.filter((a) => a.accountNumber || a.accountName || a.shortCode);
            const displayRows = Object.entries(m.display).filter(([, v]) => v);
            const hours = hoursOf(m);
            return (
              <div
                key={m.id}
                className={cn(
                  "relative overflow-hidden rounded-3xl border transition-all duration-300 ease-[var(--ease-silk)] active:scale-[0.98]",
                  active ? "col-span-2 lg:col-span-6 border-transparent bg-muted" : "border-border bg-card hover:bg-muted/60",
                )}
              >
                {active ? (
                  <div className="flex items-center gap-2 p-3">
                    {m.logoUrl ? (
                      <img src={m.logoUrl} alt="" className="h-18 w-18 shrink-0 rounded-lg object-contain" loading="lazy" />
                    ) : (
                      <span className="grid h-18 w-18 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground"><Landmark className="h-4 w-4" /></span>
                    )}
                    <span className="min-w-0 flex-1 truncate text-[13px] font-medium leading-tight">{m.name}</span>
                    {(methodsQ.data?.length ?? 0) > 1 && (                        
                      <button type="button" onClick={() => { setMethodId(""); setFailure(null); }} className="flex justify-between shrink-0 rounded-full px-2.5 py-1 min-h-9 text-xs font-medium text-gold hover:bg-background">
                        Change <ChevronDown className="h-4 w-4" /> 
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={false}
                    onClick={() => { setMethodId(m.id); setFailure(null); }}
                    className="flex min-h-[84px] w-full flex-col items-center justify-between gap-2 p-3 text-left"
                  >
                    {m.logoUrl ? (
                      <img src={m.logoUrl} alt="" className="h-18 w-18 shrink-0 rounded-lg object-contain" loading="lazy" />
                    ) : (
                      <span className="grid h-18 w-18 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground"><Landmark className="h-4 w-4" /></span>
                    )}
                    <Tip label={`Pay with ${m.name}`}><span className="line-clamp-2 text-[13px] font-medium leading-tight">{m.name}</span></Tip>
                  </button>
                )}

                {active && (
                  <div className="space-y-3 border-t border-border px-3 pb-3 pt-3">
                    {payTo.length > 0 || displayRows.length > 0 || m.instructions || amountLabel ? (
                      <div className="space-y-2.5">
                        <p className="silk-eyebrow !text-emerald">Transfer Exactly <b className="text-[12px]">{amountLabel}</b> to</p>
                        {payTo.length > 0 ? (
                          payTo.map((a, i) => (
                            <div key={i} className="space-y-1.5 text-sm">
                              <div className="space-y-1.5 rounded-2xl bg-emerald/10 px-4 py-2.5">
                                {a.accountName && (
                                  <p className="font-medium">
                                    {a.accountName}
                                    {a.accountType ? (
                                      <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                                        {a.accountType}
                                      </span>
                                    ) : null}
                                  </p>
                                )}
                                {a.accountNumber && (
                                  <div className="flex items-center justify-between">
                                    <span className="text-xs text-muted-foreground">Account</span>
                                    <Copyable value={a.accountNumber} name="account number" />
                                  </div>
                                )}
                                {amountLabel && (
                                  <div className="flex items-center justify-between">
                                    <span className="text-xs text-muted-foreground">Amount</span>
                                    <Copyable
                                      value={amountLabel}
                                      name="amount"
                                    />
                                  </div>
                                )}
                              </div>
                              {a.shortCode && (
                                <div className="flex items-center justify-between rounded-2xl bg-background/70 px-4 py-2">
                                  <span className="text-xs text-muted-foreground">Code</span>
                                  <Copyable value={a.shortCode} name="short code" />
                                </div>
                              )}
                            </div>
                          ))
                        ) : (
                          amountLabel && (
                            <div className="flex items-center justify-between rounded-2xl bg-background/70 px-4 py-2 text-sm">
                              <span className="text-xs text-muted-foreground">Amount</span>
                              <Copyable value={amountLabel} name="amount" />
                            </div>
                          )
                        )}
                        {displayRows.length > 0 && (
                          <div className="space-y-2 pt-0.5">
                            <button
                              type="button"
                              aria-expanded={detailsOpen}
                              onClick={() => setDetailsOpen((prev) => !prev)}
                              className="flex w-full items-center justify-between rounded-xl px-1 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                            >
                              <span>Additional details ({displayRows.length})</span>
                              <ChevronDown
                                className={cn(
                                  "h-4 w-4 transition-transform duration-200",
                                  detailsOpen && "rotate-180",
                                )}
                              />
                            </button>
                            {detailsOpen && (
                              <div className="space-y-1.5 rounded-2xl bg-background/50 px-3.5 py-2.5">
                                {displayRows.map(([k, v]) => (
                                  <div key={k} className="flex items-center justify-between gap-3 text-sm">
                                    <span className="text-muted-foreground">{label(k)}</span>
                                    <span className="text-right">{v}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                        {m.instructions && <p className="text-xs leading-relaxed text-emerald">{m.instructions}</p>}
                        {Number(m.feeAmount) > 0 && (
                          <p className="text-xs text-muted-foreground">Method fee: {m.feeIsPercentage ? `${m.feeAmount}%` : `${m.currencyCode} ${m.feeAmount}`}</p>
                        )}
                      </div>
                    ) : null}

                    {failure && !result && <p role="alert" className="rounded-2xl bg-destructive/10 px-3 py-2 text-xs text-destructive">{failure}</p>}

                    <Button size="lg" className="h-14 w-full bg-foreground text-[15px] text-background [background-image:none] hover:bg-foreground/90" disabled={pay.isPending} onClick={onVerifyClick}>
                      {m.kind === "cash_on_delivery" ? "Confirm cash on delivery" : "Verify payment"}
                    </Button>
                    {hours && <p className="text-center text-[11px] text-muted-foreground">{hours}</p>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Reference / receipt: a blocking modal (no swipe, no outside tap) with Submit and a small Cancel. */}
      {formOpen && method && !busy && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm your payment"
          className="fixed inset-0 z-[400] flex touch-none items-end justify-center bg-background/80 p-4 backdrop-blur-md sm:items-center"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="max-h-[88dvh] w-full max-w-sm touch-auto space-y-4 overflow-y-auto overscroll-contain rounded-3xl border border-border bg-card p-6 shadow-[var(--shadow-silk-lg)] animate-silk-rise">
            <div>
              <h3 className="silk-display text-[28px] font-normal leading-tight tracking-tight">Confirm your payment</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">{method.name} · {amountLabel}</p>
            </div>

            {takesReference && (
              <label className="block text-xs font-medium text-muted-foreground">
                {method.receiptLabel}
                <input
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  maxLength={500}
                  inputMode={method.supportsUrl ? "url" : "text"}
                  autoCapitalize="characters"
                  placeholder={method.receiptPlaceholder}
                  className={inputCls}
                />
                {method.receiptHelpText && <span className="mt-1 block text-[11px] font-normal">{method.receiptHelpText}</span>}
              </label>
            )}

            {method.requiresAccountNumber && (
              <label className="block text-xs font-medium text-muted-foreground">
                {method.accountLabel}
                <input value={account} onChange={(e) => setAccount(e.target.value)} maxLength={40} inputMode="numeric" className={inputCls} />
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
                <label className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-border text-sm font-normal text-muted-foreground hover:bg-muted/40">
                  <ImageUp className="h-4 w-4" />
                  {takesReference ? "Attach screenshot (optional)" : "Upload receipt screenshot"}
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      if (f.size > MAX_RECEIPT_BYTES) return void toast.error("Image must be under 10 MB");
                      setFile(f);
                      setPreview(URL.createObjectURL(f));
                    }}
                  />
                </label>
              )
            )}

            <div className="space-y-2 pt-1 text-center">
              <Button size="lg" className="h-14 w-full bg-foreground text-[15px] text-background [background-image:none] hover:bg-foreground/90" disabled={!ready} onClick={submit}>
                Submit
              </Button>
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
