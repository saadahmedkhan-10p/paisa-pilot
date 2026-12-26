"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wallet,
} from "lucide-react";
import type { FinancialSummary } from "@/lib/calculations";
import { computeMonthlyInsights, getAvailableMonths } from "@/lib/insights";
import type { ForecastWindow, RecurringSuggestion, UpcomingSummary } from "@/lib/recurring";
import type {
  BucketCategory,
  BudgetConfig,
  CategoryRule,
  RecurrenceFrequency,
  RecurringCommitment,
  ReviewStatus,
  SyncStatus,
  Transaction,
  TransactionType,
} from "@/lib/types";

const BUCKET_COLORS: Record<BucketCategory, string> = {
  Needs: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Wants: "bg-amber-50 text-amber-800 border-amber-200",
  Savings: "bg-sky-50 text-sky-800 border-sky-200",
  Uncategorized: "bg-zinc-100 text-zinc-700 border-zinc-200",
};

const BAR_COLORS: Record<BucketCategory, string> = {
  Needs: "bg-[#12372A]",
  Wants: "bg-amber-500",
  Savings: "bg-emerald-600",
  Uncategorized: "bg-zinc-400",
};

function PaisaPilotLogo({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="PaisaPilot Logo"
    >
      <rect width="36" height="36" rx="10" fill="#10B981" fillOpacity="0.15" />
      <rect x="0.5" y="0.5" width="35" height="35" rx="9.5" stroke="#10B981" strokeOpacity="0.4" />
      <path
        d="M11 25L25 11M25 11H16M25 11V20"
        stroke="#10B981"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="13" cy="13" r="2.5" fill="#34D399" />
    </svg>
  );
}

export default function DashboardPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [summary, setSummary] = useState<FinancialSummary | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [autoSync, setAutoSync] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);

  // Filters
  const [filterBucket, setFilterBucket] = useState<BucketCategory | "All">("All");
  const [filterType, setFilterType] = useState<TransactionType | "All">("All");
  const [filterReview, setFilterReview] = useState<ReviewStatus | "All">("All");
  const [searchQuery, setSearchQuery] = useState("");

  // Bulk selection & expanded details
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [customRules, setCustomRules] = useState<CategoryRule[]>([]);
  const [showRules, setShowRules] = useState(false);
  const [budgets, setBudgets] = useState<BudgetConfig[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    new Date().toISOString().slice(0, 7)
  );
  const [merchantSort, setMerchantSort] = useState<"spent" | "count">("spent");
  const [showBudgetForm, setShowBudgetForm] = useState(false);
  const [budgetScope, setBudgetScope] = useState<"overall" | "category" | "subcategory">("overall");
  const [budgetTarget, setBudgetTarget] = useState("overall");
  const [budgetLimit, setBudgetLimit] = useState("");
  const [budgetCurrency, setBudgetCurrency] = useState("PKR");
  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(null);
  const [editBudgetScope, setEditBudgetScope] = useState<"overall" | "category" | "subcategory">("overall");
  const [editBudgetTarget, setEditBudgetTarget] = useState("");
  const [editBudgetLimit, setEditBudgetLimit] = useState("");

  // Phase 4: Recurring & Forecast state
  const [commitments, setCommitments] = useState<RecurringCommitment[]>([]);
  const [suggestions, setSuggestions] = useState<RecurringSuggestion[]>([]);
  const [upcoming, setUpcoming] = useState<UpcomingSummary | null>(null);
  const [forecasts, setForecasts] = useState<ForecastWindow[]>([]);
  const [showRecurringForm, setShowRecurringForm] = useState(false);
  const [recName, setRecName] = useState("");
  const [recAmount, setRecAmount] = useState("");
  const [recFreq, setRecFreq] = useState<RecurrenceFrequency>("monthly");
  const [recDueDate, setRecDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [recType, setRecType] = useState<"EXPENSE" | "INCOME">("EXPENSE");
  const [recCategory, setRecCategory] = useState<BucketCategory>("Needs");
  const [recVariable, setRecVariable] = useState(false);
  const [activeTab, setActiveTab] = useState<"home" | "activity" | "review" | "plan">("home");

  // Manual transaction form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newMerchant, setNewMerchant] = useState("Monthly Salary");
  const [newAmount, setNewAmount] = useState("");
  const [newCurrency, setNewCurrency] = useState("PKR");
  const [newDate, setNewDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [newType, setNewType] = useState<TransactionType>("INCOME");
  const [newCategory, setNewCategory] = useState<BucketCategory>("Uncategorized");
  const [newSubcategory, setNewSubcategory] = useState("Salary");

  // Rule learning prompt
  const [rulePrompt, setRulePrompt] = useState<{
    merchant: string;
    bucket: BucketCategory;
    subCategory: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/expenses");
      if (res.status === 401) {
        setLocked(true);
        return;
      }
      setLocked(false);
      const data = await res.json();
      setTransactions(data.transactions || data.expenses || []);
      setSummary(data.summary || null);
      setSyncStatus(data.syncStatus || null);
      setCustomRules(data.customRules || []);
      setBudgets(data.budgets || []);

      const recRes = await fetch("/api/recurring");
      if (recRes.ok) {
        const recData = await recRes.json();
        setCommitments(recData.commitments || []);
        setSuggestions(recData.suggestions || []);
        setUpcoming(recData.upcoming || null);
        setForecasts(recData.forecasts || []);
      }
    } catch {
      setError("Failed to load transactions.");
    }
  }, []);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setPinError(data.error || "Authentication failed.");
      return;
    }
    setPin("");
    setLocked(false);
    await loadData();
  };

  const handleLock = async () => {
    await fetch("/api/auth", { method: "DELETE" });
    setLocked(true);
  };

  const handleSync = useCallback(
    async (fullResync = false) => {
      if (syncing) return;
      setSyncing(true);
      setError(null);
      try {
        const res = await fetch("/api/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fullResync }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Sync failed");
        } else {
          await loadData();
        }
      } catch {
        setError("Network error while syncing Gmail.");
      } finally {
        setSyncing(false);
      }
    },
    [loadData, syncing]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!autoSync) return;
    const interval = setInterval(() => {
      handleSync(false);
    }, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [autoSync, handleSync]);

  const handleUpdate = async (
    tx: Transaction,
    updates: Partial<Pick<Transaction, "primaryCategory" | "subcategory" | "transactionType" | "reviewStatus">>
  ) => {
    await fetch("/api/expenses", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: tx.id, ...updates }),
    });

    if (updates.primaryCategory && updates.primaryCategory !== "Uncategorized") {
      setRulePrompt({
        merchant: tx.merchant,
        bucket: updates.primaryCategory,
        subCategory: updates.subcategory || tx.subcategory || "General",
      });
    }

    await loadData();
  };

  const handleSaveRule = async () => {
    if (!rulePrompt) return;
    await fetch("/api/rules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "merchant",
        pattern: rulePrompt.merchant,
        bucket: rulePrompt.bucket,
        subCategory: rulePrompt.subCategory,
      }),
    });
    setRulePrompt(null);
  };

  const handleToggleRule = async (rule: CategoryRule) => {
    await fetch("/api/rules", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: rule.id, enabled: rule.enabled === false }),
    });
    await loadData();
  };

  const handleDeleteRule = async (id: string) => {
    await fetch(`/api/rules?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadData();
  };

  const handleAddBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const limitNum = parseFloat(budgetLimit);
    if (isNaN(limitNum) || limitNum <= 0) return;
    const res = await fetch("/api/budgets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scope: budgetScope,
        target: budgetScope === "overall" ? "overall" : budgetTarget,
        limit: limitNum,
        currency: budgetCurrency,
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Failed to save budget.");
      return;
    }
    setBudgetLimit("");
    setShowBudgetForm(false);
    await loadData();
  };

  const handleDeleteBudget = async (id: string) => {
    await fetch(`/api/budgets?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadData();
  };

  const handleSaveEditBudget = async (id: string) => {
    const limitNum = parseFloat(editBudgetLimit);
    if (isNaN(limitNum) || limitNum <= 0) return;
    await fetch("/api/budgets", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id,
        scope: editBudgetScope,
        target: editBudgetScope === "overall" ? "overall" : editBudgetTarget,
        limit: limitNum,
      }),
    });
    setEditingBudgetId(null);
    await loadData();
  };

  const handleConfirmSuggestion = async (s: RecurringSuggestion) => {
    await fetch("/api/recurring", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: s.name,
        merchant: s.merchant,
        amount: s.amount,
        isVariableAmount: s.isVariableAmount,
        currency: s.currency,
        transactionType: s.transactionType,
        primaryCategory: s.primaryCategory,
        subcategory: s.subcategory,
        frequency: s.frequency,
        nextDueDate: s.nextDueDate,
        source: "detected",
        confidence: s.confidence,
        evidence: s.evidence,
      }),
    });
    await loadData();
  };

  const handleDismissSuggestion = async (key: string) => {
    await fetch("/api/recurring", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "dismiss", key }),
    });
    await loadData();
  };

  const handleAddRecurring = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(recAmount);
    if (!recName.trim() || isNaN(amt) || amt <= 0) return;
    await fetch("/api/recurring", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: recName.trim(),
        merchant: recName.trim(),
        amount: amt,
        isVariableAmount: recVariable,
        currency: "PKR",
        transactionType: recType,
        primaryCategory: recCategory,
        subcategory: recType === "INCOME" ? "Salary" : "General",
        frequency: recFreq,
        nextDueDate: recDueDate,
        source: "manual",
      }),
    });
    setRecName("");
    setRecAmount("");
    setShowRecurringForm(false);
    await loadData();
  };

  const handleToggleCommitment = async (c: RecurringCommitment) => {
    await fetch("/api/recurring", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: c.id,
        status: c.status === "paused" ? "confirmed" : "paused",
      }),
    });
    await loadData();
  };

  const handleDeleteCommitment = async (id: string) => {
    await fetch(`/api/recurring?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadData();
  };

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsedAmount = parseFloat(newAmount);
    if (!newMerchant.trim() || isNaN(parsedAmount) || parsedAmount <= 0) {
      setError("Please enter a valid title and positive amount.");
      return;
    }
    const res = await fetch("/api/expenses", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        merchant: newMerchant.trim(),
        amount: parsedAmount,
        currency: newCurrency,
        transactionDate: newDate,
        transactionType: newType,
        primaryCategory: newCategory,
        subcategory: newSubcategory,
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Failed to add transaction.");
      return;
    }
    setNewAmount("");
    setShowAddForm(false);
    await loadData();
  };

  const handleDelete = async (id: string) => {
    await fetch(`/api/expenses?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadData();
  };

  const handleBulkAction = async (action: "confirm" | "mark_duplicate") => {
    if (selectedIds.size === 0) return;
    await fetch("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: Array.from(selectedIds), action }),
    });
    setSelectedIds(new Set());
    await loadData();
  };

  const reviewQueue = useMemo(
    () =>
      transactions.filter(
        (t) =>
          t.reviewStatus === "NEEDS_REVIEW" ||
          t.reviewStatus === "POSSIBLE_DUPLICATE" ||
          t.duplicateStatus === "POSSIBLE_DUPLICATE"
      ),
    [transactions]
  );

  const filteredTransactions = useMemo(() => {
    return transactions.filter((t) => {
      if (filterBucket !== "All" && t.primaryCategory !== filterBucket) return false;
      if (filterType !== "All" && t.transactionType !== filterType) return false;
      if (filterReview !== "All" && t.reviewStatus !== filterReview) return false;
      if (
        searchQuery.trim() &&
        !`${t.merchant} ${t.description} ${t.subcategory}`
          .toLowerCase()
          .includes(searchQuery.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [transactions, filterBucket, filterType, filterReview, searchQuery]);

  const availableMonths = useMemo(() => getAvailableMonths(transactions), [transactions]);
  const insights = useMemo(
    () => computeMonthlyInsights(transactions, budgets, selectedMonth),
    [transactions, budgets, selectedMonth]
  );
  const insightCurrencies = useMemo(() => Object.values(insights.byCurrency), [insights]);

  if (locked) {
    return (
      <main className="min-h-screen flex items-center justify-center px-4">
        <form
          onSubmit={handleUnlock}
          className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-900/80 p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <PaisaPilotLogo className="w-8 h-8" />
            <div>
              <h1 className="text-lg font-bold">Unlock PaisaPilot</h1>
              <p className="text-[11px] text-emerald-400">Your money. Your direction.</p>
            </div>
          </div>
          <p className="text-xs text-zinc-600">
            Enter your access PIN to view financial records and sync Gmail.
          </p>
          <input
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="Enter access PIN"
            className="w-full bg-white border border-[#e5e8e3] text-[#111814] rounded-lg px-3 py-2 text-sm"
            autoFocus
          />
          {pinError && <p className="text-xs text-red-400">{pinError}</p>}
          <button
            type="submit"
            className="w-full bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium py-2 rounded-lg transition"
          >
            Unlock
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-zinc-800 pb-6">
        <div>
          <div className="flex items-center gap-3">
            <PaisaPilotLogo className="w-9 h-9" />
            <div>
              <h1 className="text-2xl font-bold tracking-tight">PaisaPilot</h1>
              <p className="text-xs text-emerald-400 font-medium">
                Your money. Your direction.
              </p>
            </div>
          </div>
          <p className="text-sm text-zinc-600 mt-1.5">
            Smart personal finance management — Needs, Wants, Savings, Refunds &amp; Transfers
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex items-center gap-2 text-xs text-zinc-600 bg-white border border-[#e5e8e3] text-[#111814] px-3 py-2 rounded-lg cursor-pointer">
            <input
              type="checkbox"
              checked={autoSync}
              onChange={(e) => setAutoSync(e.target.checked)}
              className="accent-emerald-500"
            />
            Auto-sync (5m)
          </label>

          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="bg-white hover:bg-zinc-50 border border-[#e5e8e3] text-[#111814] text-[#111814] text-xs font-medium px-3 py-2 rounded-lg transition"
          >
            {showAddForm ? "Cancel" : "+ Add Transaction"}
          </button>

          <button
            onClick={() => handleSync(true)}
            disabled={syncing}
            className="bg-white hover:bg-zinc-50 border border-[#e5e8e3] text-[#111814] disabled:opacity-50 text-[#111814] text-xs font-medium px-3 py-2 rounded-lg transition"
          >
            Full Resync (30d)
          </button>

          <button
            onClick={() => handleSync(false)}
            disabled={syncing}
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-medium px-4 py-2 rounded-lg transition"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Syncing..." : "Sync Gmail Now"}
          </button>

          <button
            onClick={handleLock}
            className="bg-white hover:bg-zinc-50 border border-[#e5e8e3] text-[#111814] text-[#111814] text-xs font-medium px-3 py-2 rounded-lg transition"
          >
            Lock
          </button>
        </div>
      </header>

      {/* Manual Transaction Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddManual}
          className="rounded-xl border border-[#e5e8e3] bg-white shadow-sm p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
        >
          <div>
            <label className="block text-xs text-zinc-600 mb-1">Title / Source</label>
            <input
              type="text"
              value={newMerchant}
              onChange={(e) => setNewMerchant(e.target.value)}
              className="w-full bg-white border border-[#e5e8e3] text-[#111814] rounded-lg px-3 py-1.5 text-xs"
              required
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-600 mb-1">Amount</label>
            <input
              type="number"
              step="0.01"
              value={newAmount}
              onChange={(e) => setNewAmount(e.target.value)}
              placeholder="e.g. 150000"
              className="w-full bg-white border border-[#e5e8e3] text-[#111814] rounded-lg px-3 py-1.5 text-xs"
              required
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-600 mb-1">Currency</label>
            <input
              type="text"
              value={newCurrency}
              onChange={(e) => setNewCurrency(e.target.value.toUpperCase())}
              className="w-full bg-white border border-[#e5e8e3] text-[#111814] rounded-lg px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-600 mb-1">Date</label>
            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="w-full bg-white border border-[#e5e8e3] text-[#111814] rounded-lg px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-600 mb-1">Type</label>
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as TransactionType)}
              className="w-full bg-white border border-[#e5e8e3] text-[#111814] rounded-lg px-2.5 py-1.5 text-xs"
            >
              <option value="INCOME">INCOME</option>
              <option value="EXPENSE">EXPENSE</option>
              <option value="TRANSFER">TRANSFER</option>
              <option value="INVESTMENT">INVESTMENT</option>
            </select>
          </div>
          <button
            type="submit"
            className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium px-4 py-2 rounded-lg transition"
          >
            Save Transaction
          </button>
        </form>
      )}

      {/* Rule Learning Prompt */}
      {rulePrompt && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-sm px-4 py-3 rounded-lg">
          <span>
            Always categorize <strong>{rulePrompt.merchant}</strong> as{" "}
            <strong>
              {rulePrompt.bucket} → {rulePrompt.subCategory}
            </strong>
            ?
          </span>
          <div className="flex gap-2">
            <button
              onClick={handleSaveRule}
              className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs px-3 py-1.5 rounded-md font-medium"
            >
              Save Rule
            </button>
            <button
              onClick={() => setRulePrompt(null)}
              className="bg-zinc-200 hover:bg-zinc-700 text-[#111814] text-xs px-3 py-1.5 rounded-md"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Error / Sync Status */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 text-red-300 text-sm px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {syncStatus && (
        <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-600 bg-white border border-[#e5e8e3] text-[#111814] px-4 py-2.5 rounded-lg">
          <span className="flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-zinc-600" />
            Last sync:{" "}
            {syncStatus.lastSyncedAt
              ? new Date(syncStatus.lastSyncedAt).toLocaleString()
              : "Never"}
          </span>
          <span>Scanned: {syncStatus.lastScannedCount}</span>
          <span>Extracted: {syncStatus.lastExtractedCount}</span>
          <span>Extraction failed: {syncStatus.lastFailedExtractionCount ?? 0}</span>
          <span>New: {syncStatus.lastNewCount}</span>
          <span>Skipped duplicates: {syncStatus.lastSkippedDuplicates}</span>
          <span>Needs review: {summary?.counts.needsReview ?? 0}</span>
          <span>Possible duplicates: {summary?.counts.possibleDuplicates ?? 0}</span>
        </div>
      )}

      {/* Month Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          <span className="text-zinc-600">Period:</span>
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="bg-white border border-[#e5e8e3] text-[#111814] rounded-lg px-3 py-1.5 text-xs text-[#111814]"
          >
            <option value="ALL">All Time</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <p className="text-[11px] text-zinc-500">
          Monthly Surplus = Income − Net Expenses (transfers &amp; investments excluded from expenses)
        </p>
      </div>

      {/* Multi-Currency Financial Insights */}
      {insightCurrencies.map((ins) => {
        const cur = ins.totals;
        const totalOut =
          cur.byBucket.Needs + cur.byBucket.Wants + cur.byBucket.Savings + cur.byBucket.Uncategorized;
        const sortedMerchants = [...ins.merchants].sort((a, b) =>
          merchantSort === "count" ? b.count - a.count : b.totalSpent - a.totalSpent
        );

        return (
          <section key={cur.currency} className="space-y-5">
            {/* Spending Alerts */}
            {ins.alerts.length > 0 && (
              <div className="space-y-2">
                {ins.alerts.map((al) => (
                  <div
                    key={al.id}
                    className={`flex items-center gap-2 text-xs px-4 py-2.5 rounded-lg border ${
                      al.severity === "critical"
                        ? "bg-red-500/10 border-red-500/30 text-red-300"
                        : "bg-amber-500/10 border-amber-500/30 text-amber-300"
                    }`}
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{al.message}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Centerpiece Hero: Deep Forest-Emerald Monthly Surplus + Key Metrics */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="rounded-3xl bg-[#12372A] text-white p-6 flex flex-col justify-between shadow-lg">
                <div>
                  <div className="text-xs font-medium text-emerald-200/80 uppercase tracking-wider">
                    Monthly Surplus · {cur.currency}
                  </div>
                  <div
                    className={`text-3xl font-bold mt-2 ${
                      ins.monthlySurplus >= 0 ? "text-white" : "text-red-300"
                    }`}
                  >
                    {cur.currency} {ins.monthlySurplus.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </div>
                </div>
                <div className="mt-5 flex items-center justify-between">
                  {ins.savingsRate !== null ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 text-xs text-emerald-200 font-medium">
                      ↗ {ins.savingsRate}% savings rate
                    </span>
                  ) : (
                    <span className="text-xs text-emerald-100/70">Income data unavailable</span>
                  )}
                  <span className="text-[11px] text-emerald-200/50 font-mono">PAISAPILOT</span>
                </div>
              </div>

              <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="rounded-2xl border border-[#e5e8e3] bg-white p-4 shadow-sm">
                  <div className="text-xs text-zinc-500">Net Expenses (Spent)</div>
                  <div className="text-lg font-bold text-[#111814] mt-1">
                    {cur.netExpenses.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </div>
                </div>
                <div className="rounded-2xl border border-[#e5e8e3] bg-white p-4 shadow-sm">
                  <div className="text-xs text-zinc-500">Income</div>
                  <div className="text-lg font-bold text-emerald-700 mt-1">
                    {cur.income.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </div>
                </div>
                <div className="rounded-2xl border border-[#e5e8e3] bg-white p-4 shadow-sm">
                  <div className="text-xs text-zinc-500">Gross Expenses</div>
                  <div className="text-lg font-bold text-[#111814] mt-1">
                    {cur.grossExpenses.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </div>
                </div>
                <div className="rounded-2xl border border-[#e5e8e3] bg-white p-4 shadow-sm">
                  <div className="text-xs text-zinc-500">Refunds</div>
                  <div className="text-lg font-bold text-sky-700 mt-1">
                    {cur.refunds > 0
                      ? `-${cur.refunds.toLocaleString(undefined, { minimumFractionDigits: 2 })}`
                      : "0.00"}
                  </div>
                </div>
                <div className="rounded-2xl border border-[#e5e8e3] bg-white p-4 shadow-sm">
                  <div className="text-xs text-zinc-500">Investments</div>
                  <div className="text-lg font-bold text-emerald-800 mt-1">
                    {cur.investments.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </div>
                </div>
                <div className="rounded-2xl border border-[#e5e8e3] bg-white p-4 shadow-sm">
                  <div className="text-xs text-zinc-500">Transfers (Excluded)</div>
                  <div className="text-lg font-bold text-zinc-500 mt-1">
                    {cur.transfers.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </div>
                </div>
              </div>
            </div>

            {/* 50/30/20 Bucket Breakdown */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {(["Needs", "Wants", "Savings", "Uncategorized"] as BucketCategory[]).map((bucket) => {
                const amount = cur.byBucket[bucket];
                const pct = totalOut > 0 ? Math.round((amount / totalOut) * 100) : 0;
                return (
                  <div
                    key={bucket}
                    onClick={() => setFilterBucket(filterBucket === bucket ? "All" : bucket)}
                    className={`cursor-pointer rounded-2xl border p-4 bg-white shadow-sm transition ${
                      filterBucket === bucket
                        ? "border-[#12372A] ring-1 ring-[#12372A]"
                        : "border-[#e5e8e3] hover:border-zinc-300"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${BUCKET_COLORS[bucket]}`}>
                        {bucket}
                      </span>
                      <span className="text-xs text-zinc-500">{pct}%</span>
                    </div>
                    <div className="mt-2 text-xl font-bold text-[#111814]">
                      {cur.currency} {amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </div>
                    <div className="mt-2.5 h-1.5 w-full bg-zinc-100 rounded-full overflow-hidden">
                      <div className={`h-full ${BAR_COLORS[bucket]}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Monthly Budgets */}
            <div className="rounded-xl border border-[#e5e8e3] bg-white shadow-sm p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#111814]">Monthly Budgets ({cur.currency})</h3>
                <button
                  onClick={() => {
                    setBudgetCurrency(cur.currency);
                    setShowBudgetForm(!showBudgetForm);
                  }}
                  className="text-xs text-emerald-400 hover:underline"
                >
                  {showBudgetForm ? "Cancel" : "+ Set Budget"}
                </button>
              </div>
              {showBudgetForm && (
                <form onSubmit={handleAddBudget} className="flex flex-wrap gap-2 items-end text-xs">
                  <select
                    value={budgetScope}
                    onChange={(e) => {
                      const s = e.target.value as "overall" | "category" | "subcategory";
                      setBudgetScope(s);
                      if (s === "overall") setBudgetTarget("overall");
                      else if (s === "category") setBudgetTarget("Needs");
                      else setBudgetTarget("Groceries");
                    }}
                    className="bg-white border border-[#e5e8e3] text-[#111814] rounded px-2.5 py-1.5"
                  >
                    <option value="overall">Overall</option>
                    <option value="category">Category</option>
                    <option value="subcategory">Subcategory</option>
                  </select>
                  {budgetScope !== "overall" && (
                    <input
                      type="text"
                      value={budgetTarget}
                      onChange={(e) => setBudgetTarget(e.target.value)}
                      placeholder="Target (e.g. Needs, Groceries)"
                      className="bg-white border border-[#e5e8e3] text-[#111814] rounded px-2.5 py-1.5"
                    />
                  )}
                  <input
                    type="number"
                    value={budgetLimit}
                    onChange={(e) => setBudgetLimit(e.target.value)}
                    placeholder="Monthly limit"
                    className="bg-white border border-[#e5e8e3] text-[#111814] rounded px-2.5 py-1.5 w-32"
                    required
                  />
                  <button
                    type="submit"
                    className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded font-medium"
                  >
                    Save
                  </button>
                </form>
              )}
              {ins.budgets.length === 0 ? (
                <p className="text-xs text-zinc-600">No budgets configured for {cur.currency}.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {ins.budgets.map((bu) => (
                    <div
                      key={bu.budget.id}
                      className="rounded-lg border border-zinc-800 bg-[#f6f7f4] p-3 space-y-2 text-xs"
                    >
                      {editingBudgetId === bu.budget.id ? (
                        <div className="space-y-2">
                          <div className="flex gap-2">
                            <select
                              value={editBudgetScope}
                              onChange={(e) =>
                                setEditBudgetScope(
                                  e.target.value as "overall" | "category" | "subcategory"
                                )
                              }
                              className="bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-xs"
                            >
                              <option value="overall">Overall</option>
                              <option value="category">Category</option>
                              <option value="subcategory">Subcategory</option>
                            </select>
                            {editBudgetScope !== "overall" && (
                              <input
                                type="text"
                                value={editBudgetTarget}
                                onChange={(e) => setEditBudgetTarget(e.target.value)}
                                className="bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-xs flex-1"
                              />
                            )}
                            <input
                              type="number"
                              value={editBudgetLimit}
                              onChange={(e) => setEditBudgetLimit(e.target.value)}
                              className="bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-xs w-24"
                            />
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleSaveEditBudget(bu.budget.id)}
                              className="bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-1 rounded text-xs"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingBudgetId(null)}
                              className="bg-zinc-200 hover:bg-zinc-700 text-[#111814] px-2.5 py-1 rounded text-xs"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-[#111814]">
                              {bu.budget.target} ({bu.budget.scope})
                            </span>
                            <div className="flex items-center gap-2">
                              <span
                                className={
                                  bu.status === "exceeded"
                                    ? "text-red-400"
                                    : bu.status === "approaching"
                                    ? "text-amber-400"
                                    : "text-emerald-400"
                                }
                              >
                                {bu.pctConsumed}%
                              </span>
                              <button
                                onClick={() => {
                                  setEditingBudgetId(bu.budget.id);
                                  setEditBudgetScope(bu.budget.scope);
                                  setEditBudgetTarget(bu.budget.target);
                                  setEditBudgetLimit(String(bu.budget.limit));
                                }}
                                className="text-zinc-600 hover:text-[#111814]"
                              >
                                Edit
                              </button>
                              <button
                                onClick={() => handleDeleteBudget(bu.budget.id)}
                                className="text-zinc-500 hover:text-red-400"
                              >
                                ×
                              </button>
                            </div>
                          </div>
                          <div className="h-1.5 w-full bg-zinc-200 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${
                                bu.status === "exceeded"
                                  ? "bg-red-500"
                                  : bu.status === "approaching"
                                  ? "bg-amber-500"
                                  : "bg-emerald-500"
                              }`}
                              style={{ width: `${Math.min(100, bu.pctConsumed)}%` }}
                            />
                          </div>
                          <div className="flex justify-between text-[11px] text-zinc-600">
                            <span>Used: {cur.currency} {bu.used.toFixed(0)}</span>
                            <span>Remaining: {cur.currency} {bu.remaining.toFixed(0)}</span>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Merchant Spending Analysis */}
            {sortedMerchants.length > 0 && (
              <div className="rounded-xl border border-[#e5e8e3] bg-white shadow-sm p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#111814]">
                    Top Merchants ({cur.currency})
                  </h3>
                  <select
                    value={merchantSort}
                    onChange={(e) => setMerchantSort(e.target.value as "spent" | "count")}
                    className="bg-white border border-[#e5e8e3] text-[#111814] rounded px-2 py-1 text-xs"
                  >
                    <option value="spent">Sort by Highest Spend</option>
                    <option value="count">Sort by Transaction Count</option>
                  </select>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="text-zinc-600 border-b border-zinc-800">
                      <tr>
                        <th className="py-2">Merchant</th>
                        <th className="py-2 text-right">Txns</th>
                        <th className="py-2 text-right">Avg</th>
                        <th className="py-2 text-right">% of Expenses</th>
                        <th className="py-2 text-right">Total Spent</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/60">
                      {sortedMerchants.slice(0, 6).map((m) => (
                        <tr key={m.merchant}>
                          <td className="py-2 font-medium text-[#111814]">{m.merchant}</td>
                          <td className="py-2 text-right text-zinc-600">{m.count}</td>
                          <td className="py-2 text-right text-zinc-600">{m.averageAmount.toFixed(0)}</td>
                          <td className="py-2 text-right text-zinc-600">{m.pctOfExpenses}%</td>
                          <td className="py-2 text-right font-mono text-[#111814]">
                            {cur.currency} {m.totalSpent.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        );
      })}

      {/* Six-Month Financial Trend */}
      {insights.trend.length > 0 && (
        <section className="rounded-xl border border-[#e5e8e3] bg-white shadow-sm p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#111814]">
              6-Month Financial Trend
            </h2>
            <div className="flex items-center gap-3 text-[11px] text-zinc-600">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> Income
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" /> Net Expenses
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-sky-500 inline-block" /> Surplus
              </span>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {(() => {
              const maxVal = Math.max(
                1,
                ...insights.trend.flatMap((pt) => [
                  pt.income,
                  pt.netExpenses,
                  Math.abs(pt.surplus),
                ])
              );
              return insights.trend.map((pt) => (
                <div
                  key={pt.month}
                  title={`Month: ${pt.month}\nIncome: ${pt.income.toFixed(0)}\nGross Expenses: ${pt.grossExpenses.toFixed(0)}\nRefunds: ${pt.refunds.toFixed(0)}\nNet Expenses: ${pt.netExpenses.toFixed(0)}\nSurplus: ${pt.surplus.toFixed(0)}`}
                  className="rounded-lg border border-zinc-800 bg-[#f6f7f4] p-3 space-y-2 text-xs"
                >
                  <div className="font-medium text-[#111814]">{pt.month}</div>
                  <div className="space-y-1.5">
                    <div className="h-1.5 bg-zinc-200 rounded overflow-hidden">
                      <div
                        className="h-full bg-emerald-500"
                        style={{ width: `${Math.round((pt.income / maxVal) * 100)}%` }}
                      />
                    </div>
                    <div className="h-1.5 bg-zinc-200 rounded overflow-hidden">
                      <div
                        className="h-full bg-amber-500"
                        style={{ width: `${Math.round((pt.netExpenses / maxVal) * 100)}%` }}
                      />
                    </div>
                    <div className="h-1.5 bg-zinc-200 rounded overflow-hidden">
                      <div
                        className={`h-full ${pt.surplus >= 0 ? "bg-sky-500" : "bg-red-500"}`}
                        style={{
                          width: `${Math.round((Math.abs(pt.surplus) / maxVal) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                  <div className="text-[11px] text-zinc-600">
                    Surplus:{" "}
                    <span className={pt.surplus >= 0 ? "text-sky-400" : "text-red-400"}>
                      {pt.surplus.toFixed(0)}
                    </span>
                  </div>
                </div>
              ));
            })()}
          </div>
        </section>
      )}

      {/* Cash-Flow Forecast & Upcoming Commitments */}
      <section id="plan-section" className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#e5e8e3] bg-white shadow-sm p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#111814]">
              Cash-Flow Forecast (Expected Future)
            </h2>
            <span className="text-[11px] text-zinc-500">Not actual bank balance</span>
          </div>
          {commitments.filter((c) => c.status === "confirmed").length === 0 ? (
            <p className="text-xs text-zinc-600">
              Insufficient recurring history. Confirm a detected pattern or add a recurring payment to see 7, 30, and 90-day forecasts.
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              {forecasts.map((f) => {
                const inc = Object.values(f.expectedIncome).reduce((s, v) => s + v, 0);
                const exp = Object.values(f.expectedExpenses).reduce((s, v) => s + v, 0);
                const net = inc - exp;
                return (
                  <div
                    key={f.days}
                    className="rounded-lg border border-zinc-800 bg-[#f6f7f4] p-3 text-xs space-y-1"
                  >
                    <div className="font-semibold text-[#111814]">Next {f.days}d</div>
                    <div className="text-emerald-400">+{inc.toFixed(0)}</div>
                    <div className="text-amber-400">-{exp.toFixed(0)}</div>
                    <div className={`font-bold ${net >= 0 ? "text-sky-400" : "text-red-400"}`}>
                      Net: {net.toFixed(0)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#e5e8e3] bg-white shadow-sm p-4 space-y-3">
          <h2 className="text-sm font-semibold text-[#111814]">Upcoming Commitments</h2>
          {!upcoming ||
          (upcoming.due7Days.length === 0 &&
            upcoming.due30Days.length === 0 &&
            upcoming.later.length === 0) ? (
            <p className="text-xs text-zinc-600">No upcoming confirmed commitments.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {[...upcoming.due7Days, ...upcoming.due30Days].slice(0, 5).map((item) => (
                <div
                  key={item.commitment.id}
                  className="flex items-center justify-between bg-[#f6f7f4] border border-zinc-800 px-3 py-2 rounded-lg"
                >
                  <div>
                    <span className="font-medium text-[#111814]">{item.commitment.name}</span>{" "}
                    <span className="text-zinc-600">
                      ({item.commitment.frequency} ·{" "}
                      {item.daysRemaining <= 0 ? "Due now" : `${item.daysRemaining}d left`})
                    </span>
                    {item.alreadyPaidThisCycle && (
                      <span className="ml-2 text-[10px] text-emerald-400">Paid this cycle</span>
                    )}
                  </div>
                  <span className="font-mono text-[#111814]">
                    {item.commitment.currency} {item.commitment.amount.toFixed(0)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Recurring Payments Manager */}
      <section className="rounded-xl border border-[#e5e8e3] bg-white shadow-sm p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#111814]">
            Recurring Payments ({commitments.length} saved · {suggestions.length} suggested)
          </h2>
          <button
            onClick={() => setShowRecurringForm(!showRecurringForm)}
            className="text-xs text-emerald-400 hover:underline"
          >
            {showRecurringForm ? "Cancel" : "+ Add Recurring Payment"}
          </button>
        </div>

        {showRecurringForm && (
          <form onSubmit={handleAddRecurring} className="flex flex-wrap gap-2 items-end text-xs">
            <input
              type="text"
              value={recName}
              onChange={(e) => setRecName(e.target.value)}
              placeholder="Name / Merchant"
              className="bg-white border border-[#e5e8e3] text-[#111814] rounded px-2.5 py-1.5"
              required
            />
            <input
              type="number"
              value={recAmount}
              onChange={(e) => setRecAmount(e.target.value)}
              placeholder="Amount (PKR)"
              className="bg-white border border-[#e5e8e3] text-[#111814] rounded px-2.5 py-1.5 w-28"
              required
            />
            <select
              value={recType}
              onChange={(e) => setRecType(e.target.value as "EXPENSE" | "INCOME")}
              className="bg-white border border-[#e5e8e3] text-[#111814] rounded px-2 py-1.5"
            >
              <option value="EXPENSE">EXPENSE</option>
              <option value="INCOME">INCOME</option>
            </select>
            <select
              value={recFreq}
              onChange={(e) => setRecFreq(e.target.value as RecurrenceFrequency)}
              className="bg-white border border-[#e5e8e3] text-[#111814] rounded px-2 py-1.5"
            >
              <option value="weekly">Weekly</option>
              <option value="biweekly">Biweekly</option>
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="yearly">Yearly</option>
            </select>
            <input
              type="date"
              value={recDueDate}
              onChange={(e) => setRecDueDate(e.target.value)}
              className="bg-white border border-[#e5e8e3] text-[#111814] rounded px-2 py-1.5"
            />
            <select
              value={recCategory}
              onChange={(e) => setRecCategory(e.target.value as BucketCategory)}
              className="bg-white border border-[#e5e8e3] text-[#111814] rounded px-2 py-1.5"
            >
              <option value="Needs">Needs</option>
              <option value="Wants">Wants</option>
              <option value="Savings">Savings</option>
              <option value="Uncategorized">Uncategorized</option>
            </select>
            <label className="flex items-center gap-1 text-zinc-600">
              <input
                type="checkbox"
                checked={recVariable}
                onChange={(e) => setRecVariable(e.target.checked)}
              />
              Variable
            </label>
            <button
              type="submit"
              className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded font-medium"
            >
              Save
            </button>
          </form>
        )}

        {suggestions.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-medium text-amber-300">Suggested Recurring Patterns</div>
            {suggestions.map((s) => (
              <div
                key={s.key}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-amber-500/5 border border-amber-500/20 px-3 py-2 rounded-lg text-xs"
              >
                <div>
                  <span className="font-medium text-zinc-100">{s.name}</span>{" "}
                  <span className="text-zinc-600">
                    ({s.currency} {s.amount.toFixed(0)} · {s.frequency} · {s.evidence.matchCount} matches ·{" "}
                    {Math.round(s.confidence * 100)}% conf)
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleConfirmSuggestion(s)}
                    className="bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 px-2.5 py-1 rounded"
                  >
                    Confirm
                  </button>
                  <button
                    onClick={() => handleDismissSuggestion(s.key)}
                    className="text-zinc-600 hover:text-[#111814] px-2 py-1"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {commitments.length > 0 && (
          <div className="space-y-2">
            {commitments.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between bg-[#f6f7f4] border border-zinc-800 px-3 py-2 rounded-lg text-xs"
              >
                <div>
                  <span className="font-medium text-[#111814]">{c.name}</span>{" "}
                  <span className="text-zinc-600">
                    ({c.currency} {c.amount.toFixed(0)} · {c.frequency} · Next:{" "}
                    {new Date(c.nextDueDate).toLocaleDateString()})
                  </span>
                  {c.isVariableAmount && (
                    <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px]">
                      Variable (Estimate)
                    </span>
                  )}
                  {c.status === "paused" && (
                    <span className="ml-2 text-amber-400">[Paused]</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleToggleCommitment(c)}
                    className="text-[#111814] hover:text-emerald-400 px-2 py-1"
                  >
                    {c.status === "paused" ? "Resume" : "Pause"}
                  </button>
                  <button
                    onClick={() => handleDeleteCommitment(c.id)}
                    className="text-zinc-500 hover:text-red-400 px-2 py-1"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Review Queue */}
      {reviewQueue.length > 0 && (
        <section id="review-queue" className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-3">
          <div className="flex items-center gap-2 text-amber-300 font-semibold text-sm">
            <AlertTriangle className="w-4 h-4" />
            Review Queue ({reviewQueue.length} items need attention)
          </div>
          <div className="space-y-2">
            {reviewQueue.slice(0, 5).map((tx) => (
              <div
                key={tx.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-zinc-900/90 border border-zinc-800 px-3 py-2 rounded-lg text-xs"
              >
                <div className="space-y-0.5">
                  <div>
                    <span className="font-medium text-zinc-100">{tx.merchant}</span>{" "}
                    <span className="text-zinc-600">
                      ({tx.currency} {tx.amount.toFixed(2)}) · {tx.transactionType} · {tx.primaryCategory} → {tx.subcategory}
                    </span>
                  </div>
                  <div className="text-[11px] text-amber-300/90">
                    {(tx.reviewReasons && tx.reviewReasons.length > 0
                      ? tx.reviewReasons.join(" ")
                      : tx.reviewReason) || tx.reviewStatus}
                    {typeof tx.merchantConfidence === "number" &&
                      ` · Merchant conf: ${Math.round(tx.merchantConfidence * 100)}%`}
                    {` · Category conf: ${Math.round((tx.classificationConfidence ?? tx.confidence) * 100)}%`}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleUpdate(tx, { reviewStatus: "CONFIRMED" })}
                    className="flex items-center gap-1 bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 px-2.5 py-1 rounded hover:bg-emerald-600/30"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Confirm
                  </button>
                  <button
                    onClick={() => handleDelete(tx.id)}
                    className="text-zinc-600 hover:text-red-400 px-2 py-1"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Filters & Bulk Actions */}
      <section id="activity-section" className="rounded-2xl border border-[#e5e8e3] bg-white shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 border-b border-[#e5e8e3]">
          <div className="flex flex-wrap items-center gap-2 w-full">
            <input
              type="text"
              placeholder="Search merchant or description..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] placeholder:text-zinc-600 rounded-xl px-3 py-1.5 text-xs flex-1 min-w-[160px]"
            />
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as TransactionType | "All")}
              className="bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-xl px-2.5 py-1.5 text-xs"
            >
              <option value="All">All Types</option>
              <option value="EXPENSE">EXPENSE</option>
              <option value="INCOME">INCOME</option>
              <option value="TRANSFER">TRANSFER</option>
              <option value="INVESTMENT">INVESTMENT</option>
              <option value="REFUND">REFUND</option>
              <option value="REVERSAL">REVERSAL</option>
            </select>
            <select
              value={filterReview}
              onChange={(e) => setFilterReview(e.target.value as ReviewStatus | "All")}
              className="bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-xl px-2.5 py-1.5 text-xs"
            >
              <option value="All">All Statuses</option>
              <option value="AUTO_CLASSIFIED">AUTO_CLASSIFIED</option>
              <option value="NEEDS_REVIEW">NEEDS_REVIEW</option>
              <option value="CONFIRMED">CONFIRMED</option>
              <option value="POSSIBLE_DUPLICATE">POSSIBLE_DUPLICATE</option>
            </select>
          </div>

          {selectedIds.size > 0 && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-zinc-600">{selectedIds.size} selected</span>
              <button
                onClick={() => handleBulkAction("confirm")}
                className="bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-1 rounded"
              >
                Mark Confirmed
              </button>
              <button
                onClick={() => handleBulkAction("mark_duplicate")}
                className="bg-zinc-200 hover:bg-zinc-700 text-[#111814] px-2.5 py-1 rounded"
              >
                Mark Duplicate
              </button>
            </div>
          )}
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="p-10 text-center text-sm text-zinc-500">
            No transactions match the current filters.
          </div>
        ) : (
          <div className="divide-y divide-[#e5e8e3]">
            {filteredTransactions.map((tx) => (
              <div key={tx.id} className="px-4 py-3 hover:bg-[#f6f7f4]/60 transition">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(tx.id)}
                      onChange={(e) => {
                        const next = new Set(selectedIds);
                        if (e.target.checked) next.add(tx.id);
                        else next.delete(tx.id);
                        setSelectedIds(next);
                      }}
                      className="accent-[#12372A] shrink-0"
                    />
                    <button
                      type="button"
                      onClick={() => setExpandedId(expandedId === tx.id ? null : tx.id)}
                      className="text-left min-w-0"
                    >
                      <div className="font-semibold text-sm text-[#111814] truncate">
                        {tx.merchant}
                      </div>
                      <div className="text-[11px] text-zinc-500 truncate">
                        {new Date(tx.transactionDate).toLocaleDateString()} · {tx.primaryCategory} / {tx.subcategory}
                      </div>
                    </button>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <div
                        className={`font-mono text-sm font-semibold ${
                          tx.transactionType === "INCOME"
                            ? "text-emerald-700"
                            : tx.transactionType === "TRANSFER"
                            ? "text-zinc-600"
                            : "text-[#111814]"
                        }`}
                      >
                        {tx.transactionType === "INCOME" ? "+" : ""}
                        {tx.currency} {tx.amount.toFixed(2)}
                      </div>
                      <div className="text-[10px] text-zinc-600">{tx.transactionType}</div>
                    </div>
                    <button
                      onClick={() => handleDelete(tx.id)}
                      className="text-zinc-600 hover:text-red-600 transition p-1"
                      title="Delete transaction"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {expandedId === tx.id && (
                  <div className="mt-2.5 pt-2.5 border-t border-[#e5e8e3] text-xs text-zinc-600 space-y-2">
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={tx.transactionType}
                        onChange={(e) =>
                          handleUpdate(tx, { transactionType: e.target.value as TransactionType })
                        }
                        className="bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-2 py-1 text-xs"
                      >
                        <option value="EXPENSE">EXPENSE</option>
                        <option value="INCOME">INCOME</option>
                        <option value="TRANSFER">TRANSFER</option>
                        <option value="INVESTMENT">INVESTMENT</option>
                        <option value="REFUND">REFUND</option>
                        <option value="REVERSAL">REVERSAL</option>
                      </select>
                      <select
                        value={tx.primaryCategory}
                        onChange={(e) =>
                          handleUpdate(tx, { primaryCategory: e.target.value as BucketCategory })
                        }
                        className="bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-2 py-1 text-xs"
                      >
                        <option value="Needs">Needs</option>
                        <option value="Wants">Wants</option>
                        <option value="Savings">Savings</option>
                        <option value="Uncategorized">Uncategorized</option>
                      </select>
                    </div>
                    <div>
                      <strong>Original:</strong> {tx.originalMerchant} · <strong>Source:</strong> {tx.categorizedBy}
                    </div>
                    {tx.lineItems && (
                      <div>
                        <strong>Items:</strong> {tx.lineItems}
                      </div>
                    )}
                    {tx.transactionReference && (
                      <div>
                        <strong>Ref:</strong> {tx.transactionReference}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Saved Rules Manager */}
      <section className="rounded-xl border border-[#e5e8e3] bg-white shadow-sm p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#111814]">
            User Categorization Rules ({customRules.length})
          </h2>
          <button
            onClick={() => setShowRules(!showRules)}
            className="text-xs text-emerald-400 hover:underline"
          >
            {showRules ? "Hide Rules" : "Manage Rules"}
          </button>
        </div>
        {showRules && (
          <div className="space-y-2">
            {customRules.length === 0 ? (
              <p className="text-xs text-zinc-600">No custom rules saved yet.</p>
            ) : (
              customRules.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between bg-zinc-950/70 border border-zinc-800 px-3 py-2 rounded-lg text-xs"
                >
                  <div>
                    <span className="font-medium text-[#111814]">{r.pattern}</span>{" "}
                    <span className="text-zinc-600">
                      ({r.type}) → {r.bucket} / {r.subCategory}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleToggleRule(r)}
                      className={`px-2 py-1 rounded ${
                        r.enabled === false
                          ? "bg-zinc-200 text-zinc-600"
                          : "bg-emerald-600/20 text-emerald-300"
                      }`}
                    >
                      {r.enabled === false ? "Disabled" : "Enabled"}
                    </button>
                    <button
                      onClick={() => handleDeleteRule(r.id)}
                      className="text-zinc-600 hover:text-red-400 px-2 py-1"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </section>
    </main>
  );
}
