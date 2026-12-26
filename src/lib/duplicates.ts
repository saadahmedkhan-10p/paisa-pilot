import { DuplicateStatus, Transaction } from "./types";

export interface DuplicateCheckResult {
  duplicateStatus: DuplicateStatus;
  matchedTransactionId: string | null;
  reason?: string;
}

function sameCalendarDay(isoA: string, isoB: string): boolean {
  return isoA.slice(0, 10) === isoB.slice(0, 10);
}

export function detectDuplicate(
  candidate: Pick<
    Transaction,
    "messageId" | "transactionReference" | "merchant" | "amount" | "currency" | "transactionDate"
  >,
  existing: Transaction[]
): DuplicateCheckResult {
  // Never re-import an email that was already soft-deleted by the user
  const deletedMatch = existing.find(
    (t) => t.deletedAt && candidate.messageId && t.messageId === candidate.messageId
  );
  if (deletedMatch) {
    return {
      duplicateStatus: "CONFIRMED_DUPLICATE",
      matchedTransactionId: deletedMatch.id,
      reason: "Previously deleted email messageId",
    };
  }

  const active = existing.filter((t) => !t.deletedAt && t.duplicateStatus !== "CONFIRMED_DUPLICATE");

  for (const t of active) {
    // 1. Exact email messageId match
    if (candidate.messageId && t.messageId === candidate.messageId) {
      return {
        duplicateStatus: "CONFIRMED_DUPLICATE",
        matchedTransactionId: t.id,
        reason: "Identical email messageId",
      };
    }

    // 2. Exact transaction reference match
    if (
      candidate.transactionReference &&
      t.transactionReference &&
      candidate.transactionReference.toLowerCase() === t.transactionReference.toLowerCase()
    ) {
      return {
        duplicateStatus: "CONFIRMED_DUPLICATE",
        matchedTransactionId: t.id,
        reason: `Identical transaction reference (${candidate.transactionReference})`,
      };
    }

    // 3. Same merchant, amount, currency, and calendar day
    if (
      candidate.merchant.toLowerCase() === t.merchant.toLowerCase() &&
      candidate.amount === t.amount &&
      candidate.currency.toUpperCase() === t.currency.toUpperCase() &&
      sameCalendarDay(candidate.transactionDate, t.transactionDate)
    ) {
      // If both have distinct transaction references, they are separate legitimate purchases
      if (
        candidate.transactionReference &&
        t.transactionReference &&
        candidate.transactionReference !== t.transactionReference
      ) {
        continue;
      }

      return {
        duplicateStatus: "POSSIBLE_DUPLICATE",
        matchedTransactionId: t.id,
        reason: "Same merchant, amount, currency, and date",
      };
    }
  }

  return {
    duplicateStatus: "UNIQUE",
    matchedTransactionId: null,
  };
}
