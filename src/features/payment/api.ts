// src/features/payment/api.ts
//
// Payment endpoints of the Buyer Frontend API:
//   GET  /payments/orders/{id}/methods/        payment methods for an order
//   POST /payments/attempts/                   create an attempt (idempotent)
//   POST /payments/attempts/{id}/receipt/      attach an uploaded receipt asset
//   POST /payments/attempts/{id}/verify/       verify, body {} - synchronous, the answer is final (no polling)
//   GET  /payments/orders/{id}/attempts/       attempts for an order

import { api } from "@/shared/api/client";

export interface MerchantAccount {
  accountName: string;
  accountNumber: string;
  shortCode: string;
  accountType: string;
}

/** Everything the payment form needs is data-driven from the method (contract §17.1). */
export interface PaymentMethod {
  id: string;
  code: string;
  name: string;
  kind: string;
  description: string;
  instructions: string;
  logoUrl: string | null;
  currencyCode: string;
  feeAmount: string;
  feeIsPercentage: boolean;
  supportsScreenshot: boolean;
  supportsUrl: boolean;
  supportsTransactionId: boolean;
  requiresAccountNumber: boolean;
  receiptLabel: string;
  receiptPlaceholder: string;
  receiptHelpText: string;
  accountLabel: string;
  /** Digits the bank needs for the payer-account field (e.g. 5 = last 5 digits). null → not sent by the server yet. */
  accountLength: number | null;
  estimatedProcessingHours: number | null;
  /** Where the buyer sends the money. */
  merchantAccounts: MerchantAccount[];
  /** Extra display facts (bank name, branch, holder…). */
  display: Record<string, string>;
}

/**
 * Attempt status (payment-verification contract §4):
 *  initiated / receipt_submitted → not verified yet: call verify
 *  verified      → money confirmed, final
 *  failed        → the bank confirmed the receipt but it breaks our rules (amount, receiving account, > 24 h): new attempt
 *  rejected      → no such receipt / reference already used: new attempt
 *  pending_review → bank unreachable / unsupported: the SAME attempt can be verified again later
 */
export type AttemptStatus =
  | "initiated"
  | "receipt_submitted"
  | "verified"
  | "failed"
  | "rejected"
  | "pending_review"
  | (string & {});

/** Statuses that still need (another) verify call on the same attempt. */
export const needsVerify = (s: AttemptStatus) => s === "initiated" || s === "receipt_submitted" || s === "pending_review";
/** Statuses after which the buyer must submit a brand-new attempt (new idempotency key). */
export const needsNewAttempt = (s: AttemptStatus) => s === "failed" || s === "rejected";

/** The attempt of an order that is still waiting on a verify call (the latest one), if any. */
export const openAttemptOf = (attempts: PaymentAttempt[] | undefined): PaymentAttempt | undefined => {
  if (!attempts || attempts.some((a) => a.status === "verified")) return undefined;
  return [...attempts].reverse().find((a) => needsVerify(a.status));
};

export interface PaymentAttempt {
  id: string;
  orderId: string;
  status: AttemptStatus;
  amount: string;
  receiptIdentifier: string;
  payerAccount: string;
  hasReceipt: boolean;
  verificationMessage: string;
  /** Bank / wallet the buyer paid through (when the server names it). */
  methodName: string;
  /** Receiving account the money went to, when reported. */
  paidTo: string;
  createdAt: string | null;
  verifiedAt: string | null;
}

interface RawMethod {
  id: string;
  code: string;
  name: string;
  kind: string;
  description?: string;
  instructions?: string;
  logo_url?: string | null;
  currency_code: string;
  fee_amount: string;
  fee_is_percentage: boolean;
  supports_screenshot?: boolean;
  supports_url?: boolean;
  supports_transaction_id?: boolean;
  requires_account_number?: boolean;
  receipt_label?: string;
  receipt_placeholder?: string;
  receipt_help_text?: string;
  account_label?: string;
  /** ASSUMED backend field: how many digits `payer_account` must have for this method. */
  account_length?: number | null;
  estimated_processing_hours?: number | null;
  merchant_accounts?: { account_name?: string; account_number?: string; short_code?: string; account_type?: string }[];
  display?: Record<string, unknown>;
}

interface RawAttempt {
  id: string;
  order: string;
  status: string;
  amount: string;
  receipt_identifier?: string;
  payer_account?: string;
  receipt_asset?: unknown;
  verification_message?: string;
  payment_method?: string | { id?: string; name?: string; code?: string } | null;
  payment_method_name?: string;
  merchant_account?: { account_name?: string; account_number?: string } | null;
  created_at?: string;
  verified_at?: string | null;
  updated_at?: string;
}

const mapMethod = (m: RawMethod): PaymentMethod => ({
  id: m.id,
  code: m.code,
  name: m.name,
  kind: m.kind,
  description: m.description ?? "",
  instructions: m.instructions ?? "",
  logoUrl: m.logo_url ?? null,
  currencyCode: m.currency_code,
  feeAmount: m.fee_amount,
  feeIsPercentage: m.fee_is_percentage,
  supportsScreenshot: m.supports_screenshot ?? false,
  supportsUrl: m.supports_url ?? false,
  supportsTransactionId: m.supports_transaction_id ?? false,
  requiresAccountNumber: m.requires_account_number ?? false,
  receiptLabel: m.receipt_label || "Transaction reference",
  receiptPlaceholder: m.receipt_placeholder ?? "",
  receiptHelpText: m.receipt_help_text ?? "",
  accountLabel: m.account_label || "Account number",
  accountLength: typeof m.account_length === "number" && m.account_length > 0 ? m.account_length : null,
  estimatedProcessingHours: m.estimated_processing_hours ?? null,
  merchantAccounts: (m.merchant_accounts ?? []).map((a) => ({
    accountName: a.account_name ?? "",
    accountNumber: a.account_number ?? "",
    shortCode: a.short_code ?? "",
    accountType: a.account_type ?? "",
  })),
  display: Object.fromEntries(Object.entries(m.display ?? {}).map(([k, v]) => [k, String(v)])),
});

const mapAttempt = (a: RawAttempt): PaymentAttempt => ({
  id: a.id,
  orderId: a.order,
  status: a.status,
  amount: a.amount,
  receiptIdentifier: a.receipt_identifier ?? "",
  payerAccount: a.payer_account ?? "",
  hasReceipt: a.receipt_asset != null && a.receipt_asset !== "",
  verificationMessage: a.verification_message ?? "",
  methodName: a.payment_method_name ?? (a.payment_method && typeof a.payment_method === "object" ? a.payment_method.name ?? "" : ""),
  paidTo: a.merchant_account ? [a.merchant_account.account_name, a.merchant_account.account_number].filter(Boolean).join(" · ") : "",
  createdAt: a.created_at ?? null,
  verifiedAt: a.verified_at ?? null,
});

export const paymentApi = {
  methods: async (orderId: string): Promise<PaymentMethod[]> =>
    (await api.get<RawMethod[]>(`/payments/orders/${orderId}/methods/`)).map(mapMethod),

  createAttempt: async (p: {
    orderId: string;
    methodId: string;
    idempotencyKey: string;
    receiptIdentifier?: string;
    payerAccount?: string;
    receiptAssetId?: string;
  }) =>
    mapAttempt(
      await api.post<RawAttempt>("/payments/attempts/", {
        body: {
          order_id: p.orderId,
          payment_method_id: p.methodId,
          idempotency_key: p.idempotencyKey,
          ...(p.receiptIdentifier ? { receipt_identifier: p.receiptIdentifier } : {}),
          ...(p.payerAccount ? { payer_account: p.payerAccount } : {}),
          ...(p.receiptAssetId ? { receipt_asset_id: p.receiptAssetId } : {}),
        },
      }),
    ),

  /** Attach / replace the screenshot of an attempt that is initiated, receipt_submitted or pending_review. */
  attachReceipt: async (attemptId: string, receiptAssetId: string) =>
    mapAttempt(await api.post<RawAttempt>(`/payments/attempts/${attemptId}/receipt/`, { body: { receipt_asset_id: receiptAssetId } })),

  verify: async (attemptId: string) =>
    mapAttempt(await api.post<RawAttempt>(`/payments/attempts/${attemptId}/verify/`, { body: {} })),

  attempts: async (orderId: string): Promise<PaymentAttempt[]> =>
    (await api.get<RawAttempt[]>(`/payments/orders/${orderId}/attempts/`)).map(mapAttempt),
};

/** Seconds to wait when the server answered 429 `rate_limited` (one verify per attempt per 30 s, 10/min per user). */
export function retryAfterOf(e: unknown): number | null {
  const err = e as { status?: number; code?: string; data?: unknown };
  if (err?.status !== 429 && err?.code !== "rate_limited") return null;
  const d = err.data as { error?: { details?: { retry_after?: number } } } | undefined;
  const n = Number(d?.error?.details?.retry_after);
  return Number.isFinite(n) && n > 0 ? Math.ceil(n) : 30;
}

/** The server allows one check per attempt every 30 seconds. */
export const VERIFY_COOLDOWN_S = 30;
