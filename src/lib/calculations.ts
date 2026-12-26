import { BucketCategory, Transaction } from "./types";

export interface CurrencyTotals {
  currency: string;
  income: number;
  grossExpenses: number;
  refunds: number;
  netExpenses: number;
  investments: number;
  transfers: number;
  byBucket: Record<BucketCategory, number>;
}

export interface FinancialSummary {
  byCurrency: Record<string, CurrencyTotals>;
  counts: {
    totalActive: number;
    uncategorized: number;
    needsReview: number;
    possibleDuplicates: number;
    unmatchedRefunds: number;
  };
}

function emptyCurrencyTotals(currency: string): CurrencyTotals {
  return {
    currency,
    income: 0,
    grossExpenses: 0,
    refunds: 0,
    netExpenses: 0,
    investments: 0,
    transfers: 0,
    byBucket: {
      Needs: 0,
      Wants: 0,
      Savings: 0,
      Uncategorized: 0,
    },
  };
}

export function calculateFinancialSummary(transactions: Transaction[]): FinancialSummary {
  const byCurrency: Record<string, CurrencyTotals> = {};
  const counts = {
    totalActive: 0,
    uncategorized: 0,
    needsReview: 0,
    possibleDuplicates: 0,
    unmatchedRefunds: 0,
  };

  for (const t of transactions) {
    if (t.deletedAt || t.duplicateStatus === "CONFIRMED_DUPLICATE") {
      continue;
    }

    counts.totalActive++;
    if (t.primaryCategory === "Uncategorized") counts.uncategorized++;
    if (t.reviewStatus === "NEEDS_REVIEW") counts.needsReview++;
    if (t.duplicateStatus === "POSSIBLE_DUPLICATE") counts.possibleDuplicates++;
    if ((t.transactionType === "REFUND" || t.transactionType === "REVERSAL") && !t.originalTransactionId) {
      counts.unmatchedRefunds++;
    }

    const cur = (t.currency || "PKR").toUpperCase();
    if (!byCurrency[cur]) {
      byCurrency[cur] = emptyCurrencyTotals(cur);
    }
    const bucketTotals = byCurrency[cur];

    switch (t.transactionType) {
      case "INCOME":
        bucketTotals.income += t.amount;
        break;
      case "EXPENSE":
        bucketTotals.grossExpenses += t.amount;
        bucketTotals.byBucket[t.primaryCategory] += t.amount;
        break;
      case "REFUND":
      case "REVERSAL":
        bucketTotals.refunds += t.amount;
        break;
      case "INVESTMENT":
        bucketTotals.investments += t.amount;
        bucketTotals.byBucket.Savings += t.amount;
        break;
      case "TRANSFER":
        bucketTotals.transfers += t.amount;
        break;
      default:
        break;
    }
  }

  for (const cur of Object.keys(byCurrency)) {
    byCurrency[cur].netExpenses = byCurrency[cur].grossExpenses - byCurrency[cur].refunds;
  }

  return { byCurrency, counts };
}
