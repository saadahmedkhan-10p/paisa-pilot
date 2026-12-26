import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET as rulesGet, POST as rulesPost, PATCH as rulesPatch, DELETE as rulesDelete } from "@/app/api/rules/route";
import { calculateFinancialSummary } from "@/lib/calculations";
import { classifyTransaction } from "@/lib/categorizer";
import { extractTransactionFromEmail, normalizeMerchantName } from "@/lib/extractor";
import { CategoryRule, Transaction } from "@/lib/types";

describe("Phase 2: Confidence, Normalization, and Rules", () => {
  it("computes merchantConfidence based on extraction evidence", () => {
    const known = extractTransactionFromEmail(
      "Alert",
      "POS purchase at Carrefour for PKR 1,200.00",
      "",
      "alerts.pk@sc.com"
    );
    expect(known?.merchantConfidence).toBe(0.92);

    const unknown = extractTransactionFromEmail(
      "Alert",
      "Your card was charged PKR 500.00",
      "",
      "alerts.pk@sc.com"
    );
    expect(unknown?.merchantConfidence).toBe(0.3);
  });

  it("normalizes McDonald's variants while preserving originalMerchant", () => {
    expect(normalizeMerchantName("MCDONALDS RESTAURANT G")).toBe("McDonald's");
    expect(normalizeMerchantName("MCDONALD'S RESTAURANT")).toBe("McDonald's");
  });

  it("prioritizes enabled user rules over built-in rules and ignores disabled rules", async () => {
    const rules: CategoryRule[] = [
      {
        id: "u1",
        type: "merchant",
        pattern: "Carrefour",
        bucket: "Wants",
        subCategory: "Lifestyle",
        enabled: true,
        createdAt: new Date().toISOString(),
      },
      {
        id: "u2",
        type: "merchant",
        pattern: "Shell",
        bucket: "Wants",
        subCategory: "Travel",
        enabled: false,
        createdAt: new Date().toISOString(),
      },
    ];

    const overridden = await classifyTransaction("Carrefour", "Groceries", rules);
    expect(overridden.primaryCategory).toBe("Wants");
    expect(overridden.categorizedBy).toBe("user_rule");

    const disabledFallback = await classifyTransaction("Shell", "Fuel", rules);
    expect(disabledFallback.primaryCategory).toBe("Needs");
    expect(disabledFallback.categorizedBy).toBe("builtin_rule");
  });

  it("treats existing rules without enabled property as enabled", async () => {
    const legacyRule: CategoryRule = {
      id: "legacy-1",
      type: "merchant",
      pattern: "Zubaidas",
      bucket: "Needs",
      subCategory: "Household",
      createdAt: new Date().toISOString(),
    };
    const res = await classifyTransaction("Zubaidas", "Order", [legacyRule]);
    expect(res.primaryCategory).toBe("Needs");
    expect(res.categorizedBy).toBe("user_rule");
  });

  it("preserves originalMerchant after normalization", () => {
    const res = extractTransactionFromEmail(
      "Transaction Alert",
      "Amount: PKR 470.00\nat : MCDONALDS RESTAURANT G.",
      "",
      "alerts.pk@sc.com"
    );
    expect(res?.merchant).toBe("McDonald's");
    expect(res?.originalMerchant).toBe("MCDONALDS RESTAURANT G");
  });

  it("handles legacy transactions without merchantConfidence/classificationConfidence and excludes transfers", () => {
    const legacyTx: Transaction = {
      id: "1",
      messageId: "m1",
      merchant: "HBL",
      originalMerchant: "HBL",
      description: "Transfer",
      amount: 5000,
      currency: "PKR",
      transactionDate: "2026-12-11T10:00:00.000Z",
      transactionType: "TRANSFER",
      primaryCategory: "Uncategorized",
      subcategory: "Outgoing Transfer",
      confidence: 0.75,
      reviewStatus: "NEEDS_REVIEW",
      reviewReasons: ["Transfer recipient ownership is uncertain.", "Category is uncertain."],
      duplicateStatus: "UNIQUE",
      originalTransactionId: null,
      notes: "",
      source: "GMAIL",
      categorizedBy: "context",
      createdAt: "2026-12-11T10:00:00.000Z",
      updatedAt: "2026-12-11T10:00:00.000Z",
    };

    expect(legacyTx.reviewReasons).toHaveLength(2);
    const summary = calculateFinancialSummary([legacyTx]);
    expect(summary.byCurrency.PKR.grossExpenses).toBe(0);
    expect(summary.byCurrency.PKR.transfers).toBe(5000);
  });

  it("enforces authentication on /api/rules GET, POST, PATCH, DELETE", async () => {
    process.env.APP_ACCESS_PIN = "987654";
    process.env.APP_SESSION_SECRET = "super-strong-random-session-secret-key-12345";

    expect((await rulesGet(new NextRequest("http://localhost:3000/api/rules"))).status).toBe(401);
    expect((await rulesPost(new NextRequest("http://localhost:3000/api/rules", { method: "POST" }))).status).toBe(401);
    expect((await rulesPatch(new NextRequest("http://localhost:3000/api/rules", { method: "PATCH" }))).status).toBe(401);
    expect((await rulesDelete(new NextRequest("http://localhost:3000/api/rules?id=1", { method: "DELETE" }))).status).toBe(401);
  });
});
