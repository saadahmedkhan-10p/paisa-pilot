import { Transaction } from "./types";

export function findOriginalTransactionForRefund(
  refund: Pick<Transaction, "transactionReference" | "merchant" | "amount" | "currency" | "transactionDate">,
  existing: Transaction[]
): Transaction | null {
  const candidates = existing.filter(
    (t) =>
      !t.deletedAt &&
      t.duplicateStatus !== "CONFIRMED_DUPLICATE" &&
      t.transactionType === "EXPENSE"
  );

  // 1. Match by transaction reference if available
  if (refund.transactionReference) {
    const refMatch = candidates.find(
      (t) =>
        t.transactionReference &&
        t.transactionReference.toLowerCase() === refund.transactionReference!.toLowerCase()
    );
    if (refMatch) return refMatch;
  }

  // 2. Match by merchant, currency, amount <= original.amount, within 60 days
  const refundTime = new Date(refund.transactionDate).getTime();
  const sixtyDaysMs = 60 * 24 * 60 * 60 * 1000;

  const merchantMatches = candidates
    .filter((t) => {
      const origTime = new Date(t.transactionDate).getTime();
      const withinWindow = refundTime >= origTime && refundTime - origTime <= sixtyDaysMs;
      return (
        t.merchant.toLowerCase() === refund.merchant.toLowerCase() &&
        t.currency.toUpperCase() === refund.currency.toUpperCase() &&
        refund.amount <= t.amount &&
        withinWindow
      );
    })
    .sort(
      (a, b) =>
        new Date(b.transactionDate).getTime() - new Date(a.transactionDate).getTime()
    );

  return merchantMatches[0] || null;
}
