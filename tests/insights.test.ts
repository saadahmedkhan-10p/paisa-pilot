import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { PATCH as budgetsPatch } from "@/app/api/budgets/route";
import { computeMonthlyInsights, filterTransactionsByMonth } from "@/lib/insights";
import { BudgetConfig, Transaction } from "@/lib/types";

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

describe("Phase 3: Financial Insights & Budgets", () => {
  it("calculates monthly surplus, savings rate, refunds, transfers, and investments", () => {
    const txs: Transaction[] = [
      makeTx({ transactionType: "INCOME", amount: 100000, transactionDate: "2026-12-01T10:00:00.000Z" }),
      makeTx({ transactionType: "EXPENSE", amount: 30000, merchant: "Carrefour", primaryCategory: "Needs" }),
      makeTx({ transactionType: "REFUND", amount: 5000, merchant: "Carrefour", primaryCategory: "Needs" }),
      makeTx({ transactionType: "TRANSFER", amount: 20000, merchant: "HBL" }),
      makeTx({ transactionType: "INVESTMENT", amount: 15000, merchant: "Vanguard", primaryCategory: "Savings" }),
    ];

    const res = computeMonthlyInsights(txs, [], "2026-12");
    const pkr = res.byCurrency.PKR;
    expect(pkr.totals.income).toBe(100000);
    expect(pkr.totals.grossExpenses).toBe(30000);
    expect(pkr.totals.refunds).toBe(5000);
    expect(pkr.totals.netExpenses).toBe(25000);
    expect(pkr.totals.transfers).toBe(20000);
    expect(pkr.totals.investments).toBe(15000);
    expect(pkr.monthlySurplus).toBe(75000);
    expect(pkr.savingsRate).toBe(75);
  });

  it("returns null savingsRate when income is zero", () => {
    const txs = [makeTx({ transactionType: "EXPENSE", amount: 5000 })];
    const res = computeMonthlyInsights(txs, [], "2026-12");
    expect(res.byCurrency.PKR.savingsRate).toBeNull();
  });

  it("filters transactions by month boundary and computes budgets & alerts", () => {
    const txs = [
      makeTx({ amount: 4500, merchant: "Carrefour", transactionDate: "2026-12-05T10:00:00.000Z" }),
      makeTx({ amount: 2000, merchant: "Shell", transactionDate: "2026-11-28T10:00:00.000Z" }),
    ];
    expect(filterTransactionsByMonth(txs, "2026-12")).toHaveLength(1);

    const budgets: BudgetConfig[] = [
      {
        id: "b1",
        scope: "overall",
        target: "overall",
        limit: 5000,
        currency: "PKR",
        alertThresholdPct: 80,
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
      },
    ];

    const res = computeMonthlyInsights(txs, budgets, "2026-12");
    const bu = res.byCurrency.PKR.budgets[0];
    expect(bu.used).toBe(4500);
    expect(bu.remaining).toBe(500);
    expect(bu.pctConsumed).toBe(90);
    expect(bu.status).toBe("approaching");
    expect(res.byCurrency.PKR.alerts).toHaveLength(1);
  });

  it("computes 6-month trend including grossExpenses, refunds, netExpenses, and negative surplus", () => {
    const txs = [
      makeTx({ transactionType: "EXPENSE", amount: 5000, transactionDate: "2026-11-10T10:00:00.000Z" }),
      makeTx({ transactionType: "REFUND", amount: 1000, transactionDate: "2026-11-12T10:00:00.000Z" }),
    ];
    const res = computeMonthlyInsights(txs, [], "2026-11");
    expect(res.trend).toHaveLength(1);
    expect(res.trend[0].grossExpenses).toBe(5000);
    expect(res.trend[0].refunds).toBe(1000);
    expect(res.trend[0].netExpenses).toBe(4000);
    expect(res.trend[0].surplus).toBe(-4000);
  });

  it("protects /api/budgets PATCH with authentication", async () => {
    process.env.APP_ACCESS_PIN = "987654";
    process.env.APP_SESSION_SECRET = "super-strong-random-session-secret-key-12345";
    const res = await budgetsPatch(new NextRequest("http://localhost:3000/api/budgets", { method: "PATCH" }));
    expect(res.status).toBe(401);
  });
});
