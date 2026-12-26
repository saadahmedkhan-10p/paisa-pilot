import {
  BucketCategory,
  RecurrenceFrequency,
  RecurringCommitment,
  RecurringEvidence,
  Transaction,
} from "./types";

export interface RecurringSuggestion {
  key: string;
  name: string;
  merchant: string;
  amount: number;
  isVariableAmount: boolean;
  currency: string;
  transactionType: "EXPENSE" | "INCOME";
  primaryCategory: BucketCategory;
  subcategory: string;
  frequency: RecurrenceFrequency;
  nextDueDate: string;
  confidence: number;
  evidence: RecurringEvidence;
}

export interface UpcomingItem {
  commitment: RecurringCommitment;
  dueDate: string;
  daysRemaining: number;
  alreadyPaidThisCycle: boolean;
}

export interface UpcomingSummary {
  due7Days: UpcomingItem[];
  due30Days: UpcomingItem[];
  later: UpcomingItem[];
  expectedExpenses7Days: Record<string, number>;
  expectedExpenses30Days: Record<string, number>;
  expectedIncome30Days: Record<string, number>;
  netCashFlow30Days: Record<string, number>;
}

export interface ForecastWindow {
  days: 7 | 30 | 90;
  expectedIncome: Record<string, number>;
  expectedExpenses: Record<string, number>;
  forecastedNetCashFlow: Record<string, number>;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function classifyInterval(avgDays: number): RecurrenceFrequency | null {
  if (avgDays >= 5 && avgDays <= 9) return "weekly";
  if (avgDays >= 12 && avgDays <= 17) return "biweekly";
  if (avgDays >= 25 && avgDays <= 35) return "monthly";
  if (avgDays >= 80 && avgDays <= 100) return "quarterly";
  if (avgDays >= 350 && avgDays <= 380) return "yearly";
  return null;
}

function addMonthsClamped(d: Date, months: number): void {
  const origDay = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDayOfTargetMonth = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)
  ).getUTCDate();
  d.setUTCDate(Math.min(origDay, lastDayOfTargetMonth));
}

export function addFrequencyToDate(isoDate: string, frequency: RecurrenceFrequency): string {
  const d = new Date(isoDate);
  switch (frequency) {
    case "weekly":
      d.setUTCDate(d.getUTCDate() + 7);
      break;
    case "biweekly":
      d.setUTCDate(d.getUTCDate() + 14);
      break;
    case "monthly":
      addMonthsClamped(d, 1);
      break;
    case "quarterly":
      addMonthsClamped(d, 3);
      break;
    case "yearly":
      addMonthsClamped(d, 12);
      break;
  }
  return d.toISOString();
}

function frequencyWindowDays(frequency: RecurrenceFrequency): number {
  switch (frequency) {
    case "weekly":
      return 3;
    case "biweekly":
      return 5;
    case "monthly":
      return 10;
    case "quarterly":
      return 15;
    case "yearly":
      return 30;
  }
}

export function makeRecurringKey(
  merchant: string,
  transactionType: "EXPENSE" | "INCOME",
  currency: string
): string {
  return `${transactionType}:${currency.toUpperCase()}:${merchant.trim().toLowerCase()}`;
}

export function detectRecurringPatterns(
  transactions: Transaction[],
  existingCommitments: RecurringCommitment[] = [],
  dismissedKeys: string[] = []
): RecurringSuggestion[] {
  const active = transactions.filter(
    (t) =>
      !t.deletedAt &&
      t.duplicateStatus !== "CONFIRMED_DUPLICATE" &&
      (t.transactionType === "EXPENSE" || t.transactionType === "INCOME") &&
      t.merchant !== "Unknown Merchant"
  );

  const existingKeys = new Set(
    existingCommitments.map((c) => makeRecurringKey(c.merchant, c.transactionType, c.currency))
  );
  const dismissedSet = new Set(dismissedKeys);

  const groups = new Map<string, Transaction[]>();
  for (const t of active) {
    const key = makeRecurringKey(t.merchant, t.transactionType as "EXPENSE" | "INCOME", t.currency);
    if (existingKeys.has(key) || dismissedSet.has(key)) continue;
    const list = groups.get(key) || [];
    list.push(t);
    groups.set(key, list);
  }

  const suggestions: RecurringSuggestion[] = [];

  for (const [key, list] of groups.entries()) {
    if (list.length < 2) continue;

    const sorted = [...list].sort(
      (a, b) => new Date(a.transactionDate).getTime() - new Date(b.transactionDate).getTime()
    );

    const intervals: number[] = [];
    for (let i = 1; i < sorted.length; i++) {
      const diffDays =
        (new Date(sorted[i].transactionDate).getTime() -
          new Date(sorted[i - 1].transactionDate).getTime()) /
        DAY_MS;
      intervals.push(diffDays);
    }

    const avgInterval = intervals.reduce((s, v) => s + v, 0) / intervals.length;
    const frequency = classifyInterval(avgInterval);
    if (!frequency) continue;

    // Interval consistency
    const maxDeviation = Math.max(...intervals.map((v) => Math.abs(v - avgInterval)));
    const intervalConsistency = Math.max(0, 1 - maxDeviation / Math.max(avgInterval, 1));
    if (intervalConsistency < 0.6) continue;

    // Amount consistency
    const amounts = sorted.map((t) => t.amount);
    const avgAmount = amounts.reduce((s, v) => s + v, 0) / amounts.length;
    const maxAmtDiff = Math.max(...amounts.map((a) => Math.abs(a - avgAmount)));
    const amountVariance = avgAmount > 0 ? maxAmtDiff / avgAmount : 1;
    const amountConsistency = Math.max(0, Math.round((1 - Math.min(1, amountVariance)) * 100) / 100);
    const isVariableAmount = amountVariance > 0.1;

    const matchBonus = Math.min(0.2, (sorted.length - 2) * 0.1);
    const confidence = Math.min(
      0.98,
      Math.round((0.5 * intervalConsistency + 0.3 * amountConsistency + matchBonus) * 100) / 100
    );

    const latest = sorted[sorted.length - 1];
    suggestions.push({
      key,
      name: latest.merchant,
      merchant: latest.merchant,
      amount: Math.round(avgAmount * 100) / 100,
      isVariableAmount,
      currency: latest.currency.toUpperCase(),
      transactionType: latest.transactionType as "EXPENSE" | "INCOME",
      primaryCategory: latest.primaryCategory,
      subcategory: latest.subcategory,
      frequency,
      nextDueDate: addFrequencyToDate(latest.transactionDate, frequency),
      confidence,
      evidence: {
        matchCount: sorted.length,
        observedFrequency: frequency,
        amountConsistency,
      },
    });
  }

  return suggestions.sort((a, b) => b.confidence - a.confidence);
}

function findMatchingTransactionInWindow(
  commitment: RecurringCommitment,
  dueIso: string,
  transactions: Transaction[],
  usedTxIds: Set<string>,
  fixedTolerance = 0.05
): Transaction | undefined {
  const dueMs = new Date(dueIso).getTime();
  const winMs = frequencyWindowDays(commitment.frequency) * DAY_MS;

  return transactions.find((t) => {
    if (
      t.deletedAt ||
      t.duplicateStatus === "CONFIRMED_DUPLICATE" ||
      usedTxIds.has(t.id) ||
      (t.transactionType !== "EXPENSE" && t.transactionType !== "INCOME") ||
      t.transactionType !== commitment.transactionType ||
      t.currency.toUpperCase() !== commitment.currency.toUpperCase() ||
      t.merchant.toLowerCase() !== commitment.merchant.toLowerCase() ||
      Math.abs(new Date(t.transactionDate).getTime() - dueMs) > winMs
    ) {
      return false;
    }

    if (commitment.isVariableAmount) {
      return t.amount >= commitment.amount * 0.25 && t.amount <= commitment.amount * 2.5;
    }

    return Math.abs(t.amount - commitment.amount) <= commitment.amount * fixedTolerance;
  });
}

export function computeUpcomingAndForecast(
  commitments: RecurringCommitment[],
  transactions: Transaction[],
  nowMs = Date.now()
): {
  upcoming: UpcomingSummary;
  forecasts: ForecastWindow[];
} {
  const confirmed = commitments.filter((c) => c.status === "confirmed");

  const due7Days: UpcomingItem[] = [];
  const due30Days: UpcomingItem[] = [];
  const later: UpcomingItem[] = [];

  const expectedExpenses7Days: Record<string, number> = {};
  const expectedExpenses30Days: Record<string, number> = {};
  const expectedIncome30Days: Record<string, number> = {};
  const usedUpcomingTxIds = new Set<string>();

  for (const c of confirmed) {
    const dueMs = new Date(c.nextDueDate).getTime();
    const daysRemaining = Math.ceil((dueMs - nowMs) / DAY_MS);
    const matchedTx = findMatchingTransactionInWindow(
      c,
      c.nextDueDate,
      transactions,
      usedUpcomingTxIds
    );
    if (matchedTx) usedUpcomingTxIds.add(matchedTx.id);
    const alreadyPaid = Boolean(matchedTx);

    const item: UpcomingItem = {
      commitment: c,
      dueDate: c.nextDueDate,
      daysRemaining,
      alreadyPaidThisCycle: alreadyPaid,
    };

    if (daysRemaining <= 7) {
      due7Days.push(item);
      if (!alreadyPaid && c.transactionType === "EXPENSE") {
        expectedExpenses7Days[c.currency] = (expectedExpenses7Days[c.currency] || 0) + c.amount;
      }
    } else if (daysRemaining <= 30) {
      due30Days.push(item);
    } else {
      later.push(item);
    }

    if (daysRemaining <= 30 && !alreadyPaid) {
      if (c.transactionType === "EXPENSE") {
        expectedExpenses30Days[c.currency] = (expectedExpenses30Days[c.currency] || 0) + c.amount;
      } else {
        expectedIncome30Days[c.currency] = (expectedIncome30Days[c.currency] || 0) + c.amount;
      }
    }
  }

  const netCashFlow30Days: Record<string, number> = {};
  const allCurs = new Set([
    ...Object.keys(expectedExpenses30Days),
    ...Object.keys(expectedIncome30Days),
  ]);
  for (const cur of allCurs) {
    netCashFlow30Days[cur] = (expectedIncome30Days[cur] || 0) - (expectedExpenses30Days[cur] || 0);
  }

  // 7, 30, 90 day forecasts
  const forecasts: ForecastWindow[] = ([7, 30, 90] as const).map((days) => {
    const horizonMs = nowMs + days * DAY_MS;
    const expectedIncome: Record<string, number> = {};
    const expectedExpenses: Record<string, number> = {};
    const usedForecastTxIds = new Set<string>();

    for (const c of confirmed) {
      let cursor = c.nextDueDate;
      let guard = 0;
      while (new Date(cursor).getTime() <= horizonMs && guard < 24) {
        guard++;
        const matched = findMatchingTransactionInWindow(
          c,
          cursor,
          transactions,
          usedForecastTxIds
        );
        if (matched) {
          usedForecastTxIds.add(matched.id);
        } else if (c.transactionType === "INCOME") {
          expectedIncome[c.currency] = (expectedIncome[c.currency] || 0) + c.amount;
        } else {
          expectedExpenses[c.currency] = (expectedExpenses[c.currency] || 0) + c.amount;
        }
        cursor = addFrequencyToDate(cursor, c.frequency);
      }
    }

    const forecastedNetCashFlow: Record<string, number> = {};
    const curs = new Set([...Object.keys(expectedIncome), ...Object.keys(expectedExpenses)]);
    for (const cur of curs) {
      forecastedNetCashFlow[cur] = (expectedIncome[cur] || 0) - (expectedExpenses[cur] || 0);
    }

    return {
      days,
      expectedIncome,
      expectedExpenses,
      forecastedNetCashFlow,
    };
  });

  return {
    upcoming: {
      due7Days: due7Days.sort((a, b) => a.daysRemaining - b.daysRemaining),
      due30Days: due30Days.sort((a, b) => a.daysRemaining - b.daysRemaining),
      later: later.sort((a, b) => a.daysRemaining - b.daysRemaining),
      expectedExpenses7Days,
      expectedExpenses30Days,
      expectedIncome30Days,
      netCashFlow30Days,
    },
    forecasts,
  };
}
