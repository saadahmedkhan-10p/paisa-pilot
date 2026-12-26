import { describe, expect, it } from "vitest";
import { detectDuplicate } from "@/lib/duplicates";
import { Transaction } from "@/lib/types";

const baseTx: Transaction = {
  id: "tx-1",
  messageId: "msg-1",
  transactionReference: "REF-100",
  merchant: "Carrefour",
  originalMerchant: "CARREFOUR",
  description: "Groceries",
  amount: 2500,
  currency: "PKR",
  transactionDate: "2026-12-11T10:00:00.000Z",
  transactionType: "EXPENSE",
  primaryCategory: "Needs",
  subcategory: "Groceries",
  confidence: 0.95,
  reviewStatus: "AUTO_CLASSIFIED",
  duplicateStatus: "UNIQUE",
  originalTransactionId: null,
  notes: "",
  source: "GMAIL",
  categorizedBy: "builtin_rule",
  createdAt: "2026-12-11T10:00:00.000Z",
  updatedAt: "2026-12-11T10:00:00.000Z",
};

describe("Duplicate Detection", () => {
  it("detects identical email messageId as CONFIRMED_DUPLICATE", () => {
    const res = detectDuplicate({ ...baseTx }, [baseTx]);
    expect(res.duplicateStatus).toBe("CONFIRMED_DUPLICATE");
  });

  it("detects identical transactionReference in different email as CONFIRMED_DUPLICATE", () => {
    const res = detectDuplicate({ ...baseTx, messageId: "msg-2" }, [baseTx]);
    expect(res.duplicateStatus).toBe("CONFIRMED_DUPLICATE");
  });

  it("treats same merchant, amount, and date with different reference IDs as UNIQUE", () => {
    const res = detectDuplicate(
      { ...baseTx, messageId: "msg-2", transactionReference: "REF-200" },
      [baseTx]
    );
    expect(res.duplicateStatus).toBe("UNIQUE");
  });

  it("flags same merchant, amount, and date without reference IDs as POSSIBLE_DUPLICATE", () => {
    const noRef = { ...baseTx, transactionReference: undefined };
    const res = detectDuplicate({ ...noRef, messageId: "msg-2" }, [noRef]);
    expect(res.duplicateStatus).toBe("POSSIBLE_DUPLICATE");
  });
});
