import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET as recGet, POST as recPost, PATCH as recPatch, DELETE as recDelete } from "@/app/api/recurring/route";
import { addFrequencyToDate, computeUpcomingAndForecast, detectRecurringPatterns } from "@/lib/recurring";
import { RecurringCommitment, Transaction } from "@/lib/types";

function makeTx(overrides: Partial<Transaction>): Transaction {
  return {
    id: crypto.randomUUID(),
    messageId: crypto.randomUUID(),
    merchant: "Netflix",
    originalMerchant: "Netflix",
    description: "Subscription",
    amount: 1500,
    currency: "PKR",
    transactionDate: "2026-10-01T10:00:00.000Z",
    transactionType: "EXPENSE",
    primaryCategory: "Wants",
    subcategory: "Subscriptions",
    confidence: 0.9,
    reviewStatus: "AUTO_CLASSIFIED",
    duplicateStatus: "UNIQUE",
    originalTransactionId: null,
    notes: "",
    source: "GMAIL",
    categorizedBy: "builtin_rule",
    createdAt: "2026-10-01T10:00:00.000Z",
    updatedAt: "2026-10-01T10:00:00.000Z",
    ...overrides,
  };
}

describe("Phase 4: Recurring Detection & Forecasting", () => {
  it("detects monthly recurring expense and recurring income separately", () => {
    const txs = [
      makeTx({ merchant: "Netflix", amount: 1500, transactionDate: "2026-10-01T10:00:00.000Z" }),
      makeTx({ merchant: "Netflix", amount: 1500, transactionDate: "2026-11-01T10:00:00.000Z" }),
      makeTx({ merchant: "Employer", transactionType: "INCOME", amount: 150000, transactionDate: "2026-10-05T10:00:00.000Z" }),
      makeTx({ merchant: "Employer", transactionType: "INCOME", amount: 150000, transactionDate: "2026-11-05T10:00:00.000Z" }),
    ];

    const suggestions = detectRecurringPatterns(txs);
    expect(suggestions).toHaveLength(2);
    expect(suggestions.find((s) => s.merchant === "Netflix")?.frequency).toBe("monthly");
    expect(suggestions.find((s) => s.merchant === "Employer")?.transactionType).toBe("INCOME");
  });

  it("ignores transfers, refunds, and insufficient history", () => {
    const txs = [
      makeTx({ merchant: "HBL", transactionType: "TRANSFER", transactionDate: "2026-10-01T10:00:00.000Z" }),
      makeTx({ merchant: "HBL", transactionType: "TRANSFER", transactionDate: "2026-11-01T10:00:00.000Z" }),
      makeTx({ merchant: "OneOff", transactionDate: "2026-11-01T10:00:00.000Z" }),
    ];
    expect(detectRecurringPatterns(txs)).toHaveLength(0);
  });

  it("marks variable amounts when variance > 10%", () => {
    const txs = [
      makeTx({ merchant: "K-Electric", amount: 8000, transactionDate: "2026-10-10T10:00:00.000Z" }),
      makeTx({ merchant: "K-Electric", amount: 12000, transactionDate: "2026-11-10T10:00:00.000Z" }),
    ];
    const suggestions = detectRecurringPatterns(txs);
    expect(suggestions).toHaveLength(1);
    expect(suggestions[0].isVariableAmount).toBe(true);
  });

  it("computes 7, 30, 90 day forecasts and avoids double-counting paid cycles", () => {
    const nowMs = new Date("2026-12-10T00:00:00.000Z").getTime();
    const commitments: RecurringCommitment[] = [
      {
        id: "c1",
        name: "Netflix",
        merchant: "Netflix",
        amount: 1500,
        isVariableAmount: false,
        currency: "PKR",
        transactionType: "EXPENSE",
        primaryCategory: "Wants",
        subcategory: "Subscriptions",
        frequency: "monthly",
        nextDueDate: "2026-12-12T00:00:00.000Z",
        status: "confirmed",
        source: "manual",
        notes: "",
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:00:00.000Z",
      },
    ];
    const actuals = [
      makeTx({ merchant: "Netflix", amount: 1500, transactionDate: "2026-12-11T10:00:00.000Z" }),
    ];

    const { upcoming, forecasts } = computeUpcomingAndForecast(commitments, actuals, nowMs);
    expect(upcoming.due7Days[0].alreadyPaidThisCycle).toBe(true);
    expect(forecasts[0].expectedExpenses.PKR || 0).toBe(0); // 7d already paid
    expect(forecasts[2].expectedExpenses.PKR).toBe(3000); // Jan + Feb
  });

  it("enforces authentication on /api/recurring endpoints", async () => {
    process.env.APP_ACCESS_PIN = "987654";
    process.env.APP_SESSION_SECRET = "super-strong-random-session-secret-key-12345";

    expect((await recGet(new NextRequest("http://localhost:3000/api/recurring"))).status).toBe(401);
    expect((await recPost(new NextRequest("http://localhost:3000/api/recurring", { method: "POST" }))).status).toBe(401);
    expect((await recPatch(new NextRequest("http://localhost:3000/api/recurring", { method: "PATCH" }))).status).toBe(401);
    expect((await recDelete(new NextRequest("http://localhost:3000/api/recurring?id=1", { method: "DELETE" }))).status).toBe(401);
  });

  it("matches fixed-amount within 5% tolerance and rejects unrelated smaller/larger purchases", () => {
    const nowMs = new Date("2026-12-10T00:00:00.000Z").getTime();
    const baseCommitment: RecurringCommitment = {
      id: "c-fixed",
      name: "Internet",
      merchant: "StormFiber",
      amount: 3000,
      isVariableAmount: false,
      currency: "PKR",
      transactionType: "EXPENSE",
      primaryCategory: "Needs",
      subcategory: "Internet",
      frequency: "monthly",
      nextDueDate: "2026-12-12T00:00:00.000Z",
      status: "confirmed",
      source: "manual",
      notes: "",
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    };

    // Small variation (3100 vs 3000 = 3.3%) -> matches
    const smallVar = makeTx({ merchant: "StormFiber", amount: 3100, transactionDate: "2026-12-11T00:00:00.000Z" });
    expect(computeUpcomingAndForecast([baseCommitment], [smallVar], nowMs).upcoming.due7Days[0].alreadyPaidThisCycle).toBe(true);

    // Unrelated smaller (500) or larger (8000) -> does NOT match
    const smaller = makeTx({ merchant: "StormFiber", amount: 500, transactionDate: "2026-12-11T00:00:00.000Z" });
    const larger = makeTx({ merchant: "StormFiber", amount: 8000, transactionDate: "2026-12-11T00:00:00.000Z" });
    expect(computeUpcomingAndForecast([baseCommitment], [smaller], nowMs).upcoming.due7Days[0].alreadyPaidThisCycle).toBe(false);
    expect(computeUpcomingAndForecast([baseCommitment], [larger], nowMs).upcoming.due7Days[0].alreadyPaidThisCycle).toBe(false);

    // Wrong type or currency -> does NOT match
    const wrongType = makeTx({ merchant: "StormFiber", amount: 3000, transactionType: "INCOME", transactionDate: "2026-12-11T00:00:00.000Z" });
    const wrongCur = makeTx({ merchant: "StormFiber", amount: 3000, currency: "USD", transactionDate: "2026-12-11T00:00:00.000Z" });
    expect(computeUpcomingAndForecast([baseCommitment], [wrongType, wrongCur], nowMs).upcoming.due7Days[0].alreadyPaidThisCycle).toBe(false);
  });

  it("handles variable-amount matching and prevents one tx from satisfying two commitments", () => {
    const nowMs = new Date("2026-12-10T00:00:00.000Z").getTime();
    const c1: RecurringCommitment = {
      id: "c-var-1",
      name: "K-Electric",
      merchant: "K-Electric",
      amount: 10000,
      isVariableAmount: true,
      currency: "PKR",
      transactionType: "EXPENSE",
      primaryCategory: "Needs",
      subcategory: "Electricity",
      frequency: "monthly",
      nextDueDate: "2026-12-12T00:00:00.000Z",
      status: "confirmed",
      source: "manual",
      notes: "",
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    };
    const c2: RecurringCommitment = { ...c1, id: "c-var-2", name: "K-Electric 2" };
    const tx = makeTx({ merchant: "K-Electric", amount: 14000, transactionDate: "2026-12-11T00:00:00.000Z" });

    const res = computeUpcomingAndForecast([c1, c2], [tx], nowMs);
    expect(res.upcoming.due7Days[0].alreadyPaidThisCycle).toBe(true);
    expect(res.upcoming.due7Days[1].alreadyPaidThisCycle).toBe(false);
  });

  it("clamps month-end dates safely across February, leap years, and year boundaries", () => {
    expect(addFrequencyToDate("2025-01-31T00:00:00.000Z", "monthly").slice(0, 10)).toBe("2025-02-28");
    expect(addFrequencyToDate("2024-01-31T00:00:00.000Z", "monthly").slice(0, 10)).toBe("2024-02-29");
    expect(addFrequencyToDate("2024-02-29T00:00:00.000Z", "yearly").slice(0, 10)).toBe("2025-02-28");
    expect(addFrequencyToDate("2026-11-15T00:00:00.000Z", "quarterly").slice(0, 10)).toBe("2027-02-15");
  });
});
