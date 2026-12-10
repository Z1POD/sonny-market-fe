import { describe, expect, it } from "vitest";
import { needsNewAttempt, needsVerify, openAttemptOf, type PaymentAttempt } from "./api";

const att = (id: string, status: string): PaymentAttempt => ({
  id, orderId: "o", status, amount: "10.00", receiptIdentifier: "", payerAccount: "", hasReceipt: false, verificationMessage: "", methodName: "", paidTo: "", createdAt: null, verifiedAt: null,
});

describe("payment attempt statuses (verification contract §4)", () => {
  it("verifies initiated, receipt_submitted and pending_review; the rest are final", () => {
    for (const s of ["initiated", "receipt_submitted", "pending_review"]) expect(needsVerify(s)).toBe(true);
    for (const s of ["verified", "failed", "rejected"]) expect(needsVerify(s)).toBe(false);
  });

  it("failed and rejected require a brand-new attempt", () => {
    expect(needsNewAttempt("failed")).toBe(true);
    expect(needsNewAttempt("rejected")).toBe(true);
    expect(needsNewAttempt("pending_review")).toBe(false);
    expect(needsNewAttempt("verified")).toBe(false);
  });

  it("picks the latest attempt still waiting on a verify call", () => {
    expect(openAttemptOf([att("a", "rejected"), att("b", "pending_review")])?.id).toBe("b");
    expect(openAttemptOf([att("a", "pending_review"), att("b", "receipt_submitted")])?.id).toBe("b");
    expect(openAttemptOf([att("a", "failed")])).toBeUndefined();
    expect(openAttemptOf(undefined)).toBeUndefined();
  });

  it("offers nothing to resume once an attempt is verified", () => {
    expect(openAttemptOf([att("a", "pending_review"), att("b", "verified")])).toBeUndefined();
  });
});

import { retryAfterOf } from "./api";
describe("retryAfterOf", () => {
  it("reads retry_after from a 429 and defaults to 30", () => {
    expect(retryAfterOf({ status: 429, code: "rate_limited", data: { error: { details: { retry_after: 27 } } } })).toBe(27);
    expect(retryAfterOf({ status: 429, data: null })).toBe(30);
    expect(retryAfterOf({ status: 400 })).toBeNull();
  });
});
