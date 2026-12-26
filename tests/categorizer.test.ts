import { describe, expect, it } from "vitest";
import { classifyTransaction } from "@/lib/categorizer";

describe("Transaction Classification", () => {
  it("classifies grocery purchase as Needs / Groceries", async () => {
    const res = await classifyTransaction("Carrefour", "Card purchase at Carrefour");
    expect(res.transactionType).toBe("EXPENSE");
    expect(res.primaryCategory).toBe("Needs");
    expect(res.subcategory).toBe("Groceries");
  });

  it("classifies restaurant purchase as Wants / Dining Out", async () => {
    const res = await classifyTransaction("Starbucks", "Coffee order");
    expect(res.primaryCategory).toBe("Wants");
    expect(res.subcategory).toBe("Dining Out");
  });

  it("classifies fuel purchase as Needs / Fuel", async () => {
    const res = await classifyTransaction("Shell", "Fuel station");
    expect(res.primaryCategory).toBe("Needs");
    expect(res.subcategory).toBe("Fuel");
  });

  it("classifies Netflix subscription as Wants / Subscriptions", async () => {
    const res = await classifyTransaction("Netflix", "Monthly subscription");
    expect(res.primaryCategory).toBe("Wants");
    expect(res.subcategory).toBe("Subscriptions");
  });

  it("classifies salary notification as INCOME", async () => {
    const res = await classifyTransaction("Employer Inc", "Monthly salary credited to your account");
    expect(res.transactionType).toBe("INCOME");
  });

  it("classifies mutual fund purchase as INVESTMENT", async () => {
    const res = await classifyTransaction("Vanguard", "Mutual fund purchase");
    expect(res.transactionType).toBe("INVESTMENT");
    expect(res.primaryCategory).toBe("Savings");
  });

  it("classifies internal bank transfer as TRANSFER", async () => {
    const res = await classifyTransaction("HBL", "Funds transfer to SadaPay", [], ["SadaPay"]);
    expect(res.transactionType).toBe("TRANSFER");
    expect(res.needsReview).toBe(false);
  });

  it("classifies HBL Transfer to Other Bank as TRANSFER with needsReview", async () => {
    const res = await classifyTransaction("Ali", "HBL Mobile | Transfer to Other Bank");
    expect(res.transactionType).toBe("TRANSFER");
    expect(res.needsReview).toBe(true);
  });

  it("classifies shopping refund as REFUND", async () => {
    const res = await classifyTransaction("Daraz", "Order refund processed");
    expect(res.transactionType).toBe("REFUND");
  });

  it("classifies transaction reversal as REVERSAL", async () => {
    const res = await classifyTransaction("SCB", "Reversed card transaction");
    expect(res.transactionType).toBe("REVERSAL");
  });

  it("classifies unknown merchant as Uncategorized with fallback source and needsReview", async () => {
    const res = await classifyTransaction("Random Shop XYZ", "Misc purchase");
    expect(res.primaryCategory).toBe("Uncategorized");
    expect(res.categorizedBy).toBe("fallback");
    expect(res.confidence).toBe(0.3);
    expect(res.needsReview).toBe(true);
  });

  it("classifies Ticket Wala as Wants / Entertainment", async () => {
    const res = await classifyTransaction("Ticket Wala", "Standard Chartered: Transaction Alert");
    expect(res.primaryCategory).toBe("Wants");
    expect(res.subcategory).toBe("Entertainment");
    expect(res.needsReview).toBe(false);
  });

  it("classifies Zubaidas as Needs / Household when product info is available, and Uncategorized when not", async () => {
    const withProduct = await classifyTransaction(
      "Zubaidas",
      "Order #26926",
      [],
      [],
      0.7,
      "Pigeon Anti-Mosquito Patch - P26926 at Zubaidas"
    );
    expect(withProduct.primaryCategory).toBe("Needs");
    expect(withProduct.subcategory).toBe("Household");
    expect(withProduct.needsReview).toBe(false);

    const withoutProduct = await classifyTransaction("Zubaidas", "Order #26926");
    expect(withoutProduct.primaryCategory).toBe("Uncategorized");
    expect(withoutProduct.needsReview).toBe(true);
  });

  it("keeps Google under review when no category rule matches", async () => {
    const res = await classifyTransaction("Google", "Standard Chartered: Transaction Alert");
    expect(res.primaryCategory).toBe("Uncategorized");
    expect(res.needsReview).toBe(true);
  });

  it("classifies SC Raast Online Banking as TRANSFER / Outgoing Transfer / NEEDS_REVIEW", async () => {
    const res = await classifyTransaction(
      "****5060",
      "Standard Chartered: Transaction Alert | SC Raast Online Banking"
    );
    expect(res.transactionType).toBe("TRANSFER");
    expect(res.primaryCategory).toBe("Uncategorized");
    expect(res.subcategory).toBe("Outgoing Transfer");
    expect(res.needsReview).toBe(true);
  });
});
