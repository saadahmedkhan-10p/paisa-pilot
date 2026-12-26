import { calculateFinancialSummary, CurrencyTotals } from "./calculations";
import { BudgetConfig, Transaction } from "./types";

export interface MerchantStat {
  merchant: string;
  currency: string;
  totalSpent: number;
  count: number;
  averageAmount: number;
  pctOfExpenses: number;
  prevMonthSpent: number;
}

export interface BudgetUtilization {
  budget: BudgetConfig;
  used: number;
  remaining: number;
  pctConsumed: number;
  status: "ok" | "approaching" | "exceeded";
}

export interface SpendingAlert {
  id: string;
  severity: "warning" | "critical";
  message: string;
}

export interface MonthlyTrendPoint {
  month: string; // YYYY-MM
  income: number;
  grossExpenses: number;
  refunds: number;
  netExpenses: number;
  surplus: number;
  investments: number;
}

export interface CurrencyInsights {
  currency: string;
  totals: CurrencyTotals;
  monthlySurplus: number;
  savingsRate: number | null; // null when income === 0
  needsPct: number;
  wantsPct: number;
  prevMonthNetExpenses: number;
  prevMonthSurplus: number;
  merchants: MerchantStat[];
  budgets: BudgetUtilization[];
  alerts: SpendingAlert[];
}

export function getMonthKey(isoDate: string): string {
  return isoDate.slice(0, 7);
}

export function getPreviousMonthKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split("-");
  const year = Number(yStr);
  const month = Number(mStr);
  if (!year || !month) return monthKey;
  const d = new Date(Date.UTC(year, month - 2, 1));
  return d.toISOString().slice(0, 7);
}

export function filterTransactionsByMonth(
  transactions: Transaction[],
  monthKey: string
): Transaction[] {
  if (monthKey === "ALL") return transactions;
  return transactions.filter((t) => getMonthKey(t.transactionDate) === monthKey);
}

export function getAvailableMonths(transactions: Transaction[]): string[] {
  const set = new Set<string>();
  for (const t of transactions) {
    if (!t.deletedAt && t.duplicateStatus !== "CONFIRMED_DUPLICATE") {
      set.add(getMonthKey(t.transactionDate));
    }
  }
  return Array.from(set).sort().reverse();
}

export function computeMonthlyInsights(
  transactions: Transaction[],
  budgets: BudgetConfig[],
  monthKey: string
): {
  byCurrency: Record<string, CurrencyInsights>;
  trend: MonthlyTrendPoint[];
} {
  const active = transactions.filter(
    (t) => !t.deletedAt && t.duplicateStatus !== "CONFIRMED_DUPLICATE"
  );
  const currentTxs = filterTransactionsByMonth(active, monthKey);
  const prevMonthKey = monthKey === "ALL" ? "ALL" : getPreviousMonthKey(monthKey);
  const prevTxs = monthKey === "ALL" ? [] : filterTransactionsByMonth(active, prevMonthKey);

  const currentSummary = calculateFinancialSummary(currentTxs);
  const prevSummary = calculateFinancialSummary(prevTxs);

  const byCurrency: Record<string, CurrencyInsights> = {};

  for (const [cur, totals] of Object.entries(currentSummary.byCurrency)) {
    const monthlySurplus = totals.income - totals.netExpenses;
    const savingsRate =
      totals.income > 0 ? Math.round((monthlySurplus / totals.income) * 1000) / 10 : null;

    const totalCategorizedSpend = totals.byBucket.Needs + totals.byBucket.Wants;
    const needsPct =
      totalCategorizedSpend > 0
        ? Math.round((totals.byBucket.Needs / totalCategorizedSpend) * 100)
        : 0;
    const wantsPct =
      totalCategorizedSpend > 0
        ? Math.round((totals.byBucket.Wants / totalCategorizedSpend) * 100)
        : 0;

    const prevTotals = prevSummary.byCurrency[cur];
    const prevMonthNetExpenses = prevTotals ? prevTotals.netExpenses : 0;
    const prevMonthSurplus = prevTotals ? prevTotals.income - prevTotals.netExpenses : 0;

    // Merchant aggregation (EXPENSE only, excluding TRANSFER/INCOME/INVESTMENT)
    const curExpenses = currentTxs.filter(
      (t) => t.currency.toUpperCase() === cur && t.transactionType === "EXPENSE"
    );
    const prevExpenses = prevTxs.filter(
      (t) => t.currency.toUpperCase() === cur && t.transactionType === "EXPENSE"
    );

    const prevMerchantMap = new Map<string, number>();
    for (const t of prevExpenses) {
      prevMerchantMap.set(t.merchant, (prevMerchantMap.get(t.merchant) || 0) + t.amount);
    }

    const merchantMap = new Map<string, { total: number; count: number }>();
    for (const t of curExpenses) {
      const entry = merchantMap.get(t.merchant) || { total: 0, count: 0 };
      entry.total += t.amount;
      entry.count += 1;
      merchantMap.set(t.merchant, entry);
    }

    const merchants: MerchantStat[] = Array.from(merchantMap.entries())
      .map(([merchant, data]) => ({
        merchant,
        currency: cur,
        totalSpent: data.total,
        count: data.count,
        averageAmount: data.count > 0 ? data.total / data.count : 0,
        pctOfExpenses:
          totals.grossExpenses > 0
            ? Math.round((data.total / totals.grossExpenses) * 1000) / 10
            : 0,
        prevMonthSpent: prevMerchantMap.get(merchant) || 0,
      }))
      .sort((a, b) => b.totalSpent - a.totalSpent);

    // Budgets for this currency
    const curBudgets = budgets.filter((b) => b.currency.toUpperCase() === cur);
    const budgetUtils: BudgetUtilization[] = curBudgets.map((b) => {
      let used = 0;
      if (b.scope === "overall") {
        used = totals.netExpenses;
      } else if (b.scope === "category") {
        const grossCat = curExpenses
          .filter((t) => t.primaryCategory.toLowerCase() === b.target.toLowerCase())
          .reduce((s, t) => s + t.amount, 0);
        // Subtract linked refunds if any
        const linkedRefunds = currentTxs
          .filter(
            (t) =>
              t.currency.toUpperCase() === cur &&
              (t.transactionType === "REFUND" || t.transactionType === "REVERSAL") &&
              t.primaryCategory.toLowerCase() === b.target.toLowerCase()
          )
          .reduce((s, t) => s + t.amount, 0);
        used = Math.max(0, grossCat - linkedRefunds);
      } else {
        used = curExpenses
          .filter((t) => t.subcategory.toLowerCase() === b.target.toLowerCase())
          .reduce((s, t) => s + t.amount, 0);
      }

      const remaining = b.limit - used;
      const pctConsumed = b.limit > 0 ? Math.round((used / b.limit) * 100) : 0;
      const threshold = b.alertThresholdPct ?? 80;
      const status: BudgetUtilization["status"] =
        pctConsumed >= 100 ? "exceeded" : pctConsumed >= threshold ? "approaching" : "ok";

      return { budget: b, used, remaining, pctConsumed, status };
    });

    // Deduplicated Spending Alerts
    const alerts: SpendingAlert[] = [];
    const seenAlerts = new Set<string>();
    for (const bu of budgetUtils) {
      if (bu.status === "exceeded") {
        const key = `exceeded:${bu.budget.id}`;
        if (!seenAlerts.has(key)) {
          seenAlerts.add(key);
          alerts.push({
            id: key,
            severity: "critical",
            message: `${bu.budget.target} budget exceeded (${cur} ${bu.used.toFixed(0)} / ${bu.budget.limit.toFixed(0)})`,
          });
        }
      } else if (bu.status === "approaching") {
        const key = `approaching:${bu.budget.id}`;
        if (!seenAlerts.has(key)) {
          seenAlerts.add(key);
          alerts.push({
            id: key,
            severity: "warning",
            message: `${bu.budget.target} budget at ${bu.pctConsumed}% (${cur} ${bu.used.toFixed(0)} / ${bu.budget.limit.toFixed(0)})`,
          });
        }
      }
    }

    // Unusually high merchant spending (> 40% of gross expenses when >= 3 merchants exist)
    if (merchants.length >= 3 && merchants[0].pctOfExpenses > 40) {
      const key = `merchant-high:${cur}:${merchants[0].merchant}`;
      if (!seenAlerts.has(key)) {
        seenAlerts.add(key);
        alerts.push({
          id: key,
          severity: "warning",
          message: `High concentration: ${merchants[0].merchant} accounts for ${merchants[0].pctOfExpenses}% of ${cur} expenses.`,
        });
      }
    }

    byCurrency[cur] = {
      currency: cur,
      totals,
      monthlySurplus,
      savingsRate,
      needsPct,
      wantsPct,
      prevMonthNetExpenses,
      prevMonthSurplus,
      merchants,
      budgets: budgetUtils,
      alerts,
    };
  }

  // Historical monthly trend (last 6 months, primary currency or combined per month)
  const months = getAvailableMonths(active).slice(0, 6).reverse();
  const trend: MonthlyTrendPoint[] = months.map((m) => {
    const mSummary = calculateFinancialSummary(filterTransactionsByMonth(active, m));
    const firstCur = Object.values(mSummary.byCurrency)[0];
    if (!firstCur) {
      return {
        month: m,
        income: 0,
        grossExpenses: 0,
        refunds: 0,
        netExpenses: 0,
        surplus: 0,
        investments: 0,
      };
    }
    return {
      month: m,
      income: firstCur.income,
      grossExpenses: firstCur.grossExpenses,
      refunds: firstCur.refunds,
      netExpenses: firstCur.netExpenses,
      surplus: firstCur.income - firstCur.netExpenses,
      investments: firstCur.investments,
    };
  });

  return { byCurrency, trend };
}
