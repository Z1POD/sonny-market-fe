import { describe, expect, it } from "vitest";
import { shapeOf, validateForm, validateId, validatePhone, validateSuffix, validateUrl } from "./validation";
import type { PaymentMethod } from "./api";

const m = (o: Partial<PaymentMethod>): PaymentMethod => ({
  id: "1", code: "x", name: "X", kind: "bank_transfer", description: "", instructions: "", logoUrl: null, currencyCode: "ETB",
  feeAmount: "0", feeIsPercentage: false, supportsScreenshot: false, supportsUrl: false, supportsTransactionId: false,
  requiresAccountNumber: false, accountLength: null, receiptLabel: "", receiptPlaceholder: "", receiptHelpText: "", accountLabel: "Account number",
  estimatedProcessingHours: null, merchantAccounts: [], display: {}, ...o,
});

describe("validation", () => {
  it("phones", () => {
    expect(validatePhone("0911 234 567")).toBeNull();
    expect(validatePhone("+251711234567")).toBeNull();
    expect(validatePhone("0811234567")).not.toBeNull();
    expect(validatePhone("")).not.toBeNull();
  });
  it("suffix", () => {
    expect(validateSuffix("12345", 5)).toBeNull();
    expect(validateSuffix("1234", 5)).not.toBeNull();
    expect(validateSuffix("12a45", 5)).not.toBeNull();
  });
  it("url and id", () => {
    expect(validateUrl("https://apps.cbe.com.et/?id=FT123")).toBeNull();
    expect(validateUrl("ftp://x.com")).not.toBeNull();
    expect(validateUrl("not a url")).not.toBeNull();
    expect(validateId("FT23123ABCD")).toBeNull();
    expect(validateId("a b")).not.toBeNull();
    expect(validateId("123")).not.toBeNull();
  });
  it("shape and form", () => {
    const s = shapeOf(m({ supportsTransactionId: true, requiresAccountNumber: true, accountLabel: "Last 5 digits of your account" }));
    expect(s).toMatchObject({ reference: "id", account: "suffix", suffixLength: 5 });
    expect(Object.keys(validateForm(s, { reference: "", account: "", hasFile: false }))).toEqual(["reference", "account"]);
    expect(validateForm(s, { reference: "FT23123ABCD", account: "12345", hasFile: false })).toEqual({});
    expect(shapeOf(m({ requiresAccountNumber: true, accountLength: 4 })).suffixLength).toBe(4);
    const p = shapeOf(m({ kind: "mobile_money", supportsTransactionId: true, requiresAccountNumber: true, accountLabel: "Phone" }));
    expect(p.account).toBe("phone");
    const shot = shapeOf(m({ supportsScreenshot: true }));
    expect(validateForm(shot, { reference: "", account: "", hasFile: false }).screenshot).toBeTruthy();
  });
});
