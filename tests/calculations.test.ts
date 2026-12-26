import { describe, expect, it } from "vitest";
import { calculateFinancialSummary } from "@/lib/calculations";
import { Transaction } from "@/lib/types";

function makeTx(overrides: Partial<Transaction>): Transaction {
  return {
    id: crypto.randomUUID(),
    messageId: crypto.randomUUID(),
    merchant: "Test",
    originalMerchant: "Test",
    description: "Test",
    amount: 1000,
    currency: "PKR",
    transactionDate: "2026-12-11T10:00:00.000Z",
    transactionType: "EXPENSE",
    primaryCategory: "Needs",
    subcategory: "Groceries",
    confidence: 0.9,
    reviewStatus: "AUTO_CLASSIFIED",
    duplicateStatus: "UNIQUE",
    originalTransactionId: null,
    notes: "",
    source: "GMAIL",
    categorizedBy: "builtin_rule",
    createdAt: "2026-12-11T10:00:00.000Z",
    updatedAt: "2026-12-11T10:00:00.000Z",
    ...overrides,
  };
}

describe("Financial Calculations", () => {
  it("calculates gross expenses, refunds, net expenses, income, investments, and excludes transfers", () => {
    const txs: Transaction[] = [
      makeTx({ transactionType: "EXPENSE", amount: 5000, currency: "PKR" }),
      makeTx({ transactionType: "REFUND", amount: 2000, currency: "PKR" }),
      makeTx({ transactionType: "INCOME", amount: 100000, currency: "PKR" }),
      makeTx({ transactionType: "INVESTMENT", amount: 15000, currency: "PKR", primaryCategory: "Savings" }),
      makeTx({ transactionType: "TRANSFER", amount: 10000, currency: "PKR" }),
      makeTx({ transactionType: "EXPENSE", amount: 50, currency: "USD" }),
    ];

    const summary = calculateFinancialSummary(txs);
    expect(summary.byCurrency.PKR.grossExpenses).toBe(5000);
    expect(summary.byCurrency.PKR.refunds).toBe(2000);
    expect(summary.byCurrency.PKR.netExpenses).toBe(3000);
    expect(summary.byCurrency.PKR.income).toBe(100000);
    expect(summary.byCurrency.PKR.investments).toBe(15000);
    expect(summary.byCurrency.PKR.transfers).toBe(10000);
    expect(summary.byCurrency.USD.grossExpenses).toBe(50);
  });
});
