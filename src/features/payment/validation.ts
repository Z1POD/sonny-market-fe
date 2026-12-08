// Field rules for the payment-verification form. The shape of the form comes from the chosen method's flags
// (supports_url / supports_transaction_id / requires_account_number); these helpers decide what a valid value is.

import type { PaymentMethod } from "./api";

export type ReferenceKind = "url" | "id" | "either";
export type AccountKind = "phone" | "suffix";

export interface FormShape {
  reference: ReferenceKind | null;
  account: AccountKind | null;
  /** Number of digits when the account field is "last N digits". */
  suffixLength: number;
  screenshot: boolean;
  /** The screenshot is the only proof the method accepts. */
  screenshotRequired: boolean;
}

export function shapeOf(m: PaymentMethod): FormShape {
  const reference: ReferenceKind | null =
    m.supportsUrl && m.supportsTransactionId ? "either" : m.supportsUrl ? "url" : m.supportsTransactionId ? "id" : null;
  const label = m.accountLabel.toLowerCase();
  const phone = m.requiresAccountNumber && (m.kind === "mobile_money" || /phone|mobile|msisdn/.test(label));
  const n = /last\s*(\d+)|(\d+)\s*digit/.exec(label);
  // Server-provided length wins, then a number in the label ("last 5 digits"), then the usual 5.
  const suffixLength = m.accountLength ?? (n ? Number(n[1] ?? n[2]) : 5);
  return {
    reference,
    account: m.requiresAccountNumber ? (phone ? "phone" : "suffix") : null,
    suffixLength: suffixLength >= 2 && suffixLength <= 20 ? suffixLength : 5,
    screenshot: m.supportsScreenshot,
    screenshotRequired: m.supportsScreenshot && reference === null,
  };
}

/** Ethiopian mobile numbers: 09xxxxxxxx / 07xxxxxxxx, with an optional +251 / 251 prefix. */
const PHONE = /^(?:\+?251|0)([79]\d{8})$/;

export const cleanPhone = (v: string) => v.replace(/[\s\-().]/g, "");

export function validatePhone(v: string): string | null {
  const c = cleanPhone(v);
  if (!c) return "Enter the phone number you paid from";
  if (!PHONE.test(c)) return "Enter a valid mobile number, e.g. 0911 234 567";
  return null;
}

export function validateSuffix(v: string, n: number): string | null {
  const c = v.replace(/\s/g, "");
  if (!c) return `Enter the last ${n} digits of your account`;
  if (!/^\d+$/.test(c)) return "Digits only";
  if (c.length !== n) return `Enter exactly the last ${n} digits`;
  return null;
}

export function validateUrl(v: string): string | null {
  const t = v.trim();
  if (!t) return "Paste the receipt link";
  if (/\s/.test(t)) return "The link can't contain spaces";
  let u: URL;
  try { u = new URL(t); } catch { return "Paste the full link, starting with https://"; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return "The link must start with https://";
  if (!u.hostname.includes(".")) return "That doesn't look like a valid link";
  if (t.length > 500) return "That link is too long";
  return null;
}

export function validateId(v: string): string | null {
  const t = v.trim();
  if (!t) return "Enter the transaction ID";
  if (t.length < 6) return "That ID looks too short";
  if (t.length > 40) return "That ID looks too long";
  if (!/^[A-Za-z0-9][A-Za-z0-9\-_/]*$/.test(t)) return "Letters, numbers, - _ and / only";
  return null;
}

export function validateReference(v: string, kind: ReferenceKind): string | null {
  if (kind === "url") return validateUrl(v);
  if (kind === "id") return validateId(v);
  return /^https?:\/\//i.test(v.trim()) ? validateUrl(v) : validateId(v);
}

export interface FormErrors {
  reference?: string;
  account?: string;
  screenshot?: string;
}

/** Errors for the fields the method shows. Empty object = ready to submit. */
export function validateForm(shape: FormShape, v: { reference: string; account: string; hasFile: boolean }): FormErrors {
  const e: FormErrors = {};
  const ref = v.reference.trim();
  if (shape.reference) {
    // A reference is optional when a screenshot can stand in for it.
    if (ref || !(shape.screenshot && v.hasFile)) {
      const r = validateReference(ref, shape.reference);
      if (r) e.reference = r;
    }
  }
  if (shape.account) {
    const a = shape.account === "phone" ? validatePhone(v.account) : validateSuffix(v.account, shape.suffixLength);
    if (a) e.account = a;
  }
  if (shape.screenshotRequired && !v.hasFile) e.screenshot = "Upload a screenshot of your receipt";
  return e;
}

/** Value to send as payer_account. */
export const payerAccountOf = (shape: FormShape, v: string) =>
  shape.account === "phone" ? cleanPhone(v) : v.replace(/\s/g, "");
