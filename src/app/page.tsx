"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Command,
  Mail,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { ActivityTable } from "@/components/ActivityTable";
import { BucketBreakdown } from "@/components/BucketBreakdown";
import { BudgetManager } from "@/components/BudgetManager";
import { CommandPalette } from "@/components/CommandPalette";
import { type DashboardTab } from "@/components/constants";
import { LandingPage } from "@/components/LandingPage";
import { PaisaPilotLogo } from "@/components/PaisaPilotLogo";
import { LockScreen } from "@/components/LockScreen";
import { RecurringManager } from "@/components/RecurringManager";
import { ReviewQueue } from "@/components/ReviewQueue";
import { RulesManager } from "@/components/RulesManager";
import { TopMerchantsCard } from "@/components/TopMerchantsCard";
import { TransactionDrawer } from "@/components/TransactionDrawer";
import { TrendChart } from "@/components/TrendChart";
import {
  DEMO_BUDGETS,
  DEMO_COMMITMENTS,
  DEMO_FORECASTS,
  DEMO_RULES,
  DEMO_SUGGESTIONS,
  DEMO_SYNC_STATUS,
  DEMO_TRANSACTIONS,
  DEMO_UPCOMING,
} from "@/lib/demo-data";
import {
  computeMonthlyInsights,
  filterTransactionsByMonth,
  getAvailableMonths,
} from "@/lib/insights";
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

export default function DashboardPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [autoSync, setAutoSync] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [locked, setLocked] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [showOwnerLogin, setShowOwnerLogin] = useState(false);
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);

  // Navigation & Interactive Overlays
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");
  const [inspectedTx, setInspectedTx] = useState<Transaction | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [undoToast, setUndoToast] = useState<{ id: string; merchant: string } | null>(null);

  // Filters
  const [filterBucket, setFilterBucket] = useState<BucketCategory | "All">("All");
  const [filterType, setFilterType] = useState<TransactionType | "All">("All");
  const [filterReview, setFilterReview] = useState<ReviewStatus | "All">("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Domain Data
  const [customRules, setCustomRules] = useState<CategoryRule[]>([]);
  const [budgets, setBudgets] = useState<BudgetConfig[]>([]);
  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    new Date().toISOString().slice(0, 7)
  );
  const [selectedCurrency, setSelectedCurrency] = useState<string>("PKR");
  const [merchantSort, setMerchantSort] = useState<"spent" | "count">("spent");

  // Recurring & Forecast
  const [commitments, setCommitments] = useState<RecurringCommitment[]>([]);
  const [suggestions, setSuggestions] = useState<RecurringSuggestion[]>([]);
  const [upcoming, setUpcoming] = useState<UpcomingSummary | null>(null);
  const [forecasts, setForecasts] = useState<ForecastWindow[]>([]);

  // Manual Transaction Form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newMerchant, setNewMerchant] = useState("Monthly Salary");
  const [newAmount, setNewAmount] = useState("");
  const [newCurrency, setNewCurrency] = useState("PKR");
  const [newDate, setNewDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [newType, setNewType] = useState<TransactionType>("INCOME");
  const [newCategory, setNewCategory] = useState<BucketCategory>("Uncategorized");
  const [newSubcategory, setNewSubcategory] = useState("Salary");
  const [newNotes, setNewNotes] = useState("");

  // Rule learning prompt
  const [rulePrompt, setRulePrompt] = useState<{
    merchant: string;
    bucket: BucketCategory;
    subCategory: string;
  } | null>(null);

  const enterDemoMode = useCallback(() => {
    setError(null);
    setTransactions(DEMO_TRANSACTIONS);
    setSyncStatus(DEMO_SYNC_STATUS);
    setCustomRules(DEMO_RULES);
    setBudgets(DEMO_BUDGETS);
    setCommitments(DEMO_COMMITMENTS);
    setSuggestions(DEMO_SUGGESTIONS);
    setUpcoming(DEMO_UPCOMING);
    setForecasts(DEMO_FORECASTS);
    setSelectedMonth("2027-01");
    setSelectedCurrency("PKR");
    setActiveTab("overview");
    setFilterBucket("All");
    setFilterType("All");
    setFilterReview("All");
    setSearchQuery("");
    setSelectedIds(new Set());
    setShowOwnerLogin(false);
    setLocked(false);
    setDemoMode(true);
  }, []);

  const exitDemoMode = useCallback(() => {
    setDemoMode(false);
    setLocked(true);
    setShowOwnerLogin(false);
    setError(null);
  }, []);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/expenses");
      if (res.status === 401 || res.status === 503) {
        setLocked(true);
        setAuthChecked(true);
        return;
      }
      setLocked(false);
      setAuthChecked(true);
      const data = await res.json();
      setTransactions(data.transactions || data.expenses || []);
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
      setAuthChecked(true);
      setError("Failed to load transactions.");
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Global Ctrl+K / Cmd+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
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
    setShowOwnerLogin(false);
    setDemoMode(false);
    setLocked(false);
    await loadData();
  };

  const handleLock = async () => {
    if (demoMode) {
      exitDemoMode();
      return;
    }
    await fetch("/api/auth", { method: "DELETE" });
    setLocked(true);
    setShowOwnerLogin(false);
  };

  const handleSync = useCallback(
    async (fullResync = false) => {
      if (demoMode) {
        setError("Demo mode uses sample data. Join the waitlist on the home page for your own Gmail sync.");
        return;
      }
      if (syncing) return;
      setSyncing(true);
      setError(null);
      try {
        const res = await fetch("/api/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fullResync }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          setError(data?.error || `Sync failed (HTTP ${res.status})`);
        } else {
          await loadData();
        }
      } catch {
        setError("Network error while syncing Gmail.");
      } finally {
        setSyncing(false);
      }
    },
    [demoMode, loadData, syncing]
  );

  useEffect(() => {
    if (!autoSync || demoMode || locked) return;
    const interval = setInterval(() => {
      handleSync(false);
    }, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [autoSync, demoMode, locked, handleSync]);

  const handleUpdate = async (
    tx: Transaction,
    updates: Partial<
      Pick<
        Transaction,
        | "merchant"
        | "amount"
        | "currency"
        | "transactionDate"
        | "transactionType"
        | "primaryCategory"
        | "subcategory"
        | "notes"
        | "reviewStatus"
        | "duplicateStatus"
      >
    >
  ) => {
    if (demoMode) {
      setTransactions((prev) =>
        prev.map((item) =>
          item.id === tx.id ? { ...item, ...updates, updatedAt: new Date().toISOString() } : item
        )
      );
      if (updates.primaryCategory && updates.primaryCategory !== "Uncategorized") {
        setRulePrompt({
          merchant: updates.merchant || tx.merchant,
          bucket: updates.primaryCategory,
          subCategory: updates.subcategory || tx.subcategory || "General",
        });
      }
      return;
    }

    await fetch("/api/expenses", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: tx.id, ...updates }),
    });

    if (updates.primaryCategory && updates.primaryCategory !== "Uncategorized") {
      setRulePrompt({
        merchant: updates.merchant || tx.merchant,
        bucket: updates.primaryCategory,
        subCategory: updates.subcategory || tx.subcategory || "General",
      });
    }

    await loadData();
  };

  const handleSaveRuleFromPrompt = async () => {
    if (!rulePrompt) return;
    if (demoMode) {
      setCustomRules((prev) => [
        ...prev,
        {
          id: `demo-rule-${Date.now()}`,
          type: "merchant",
          pattern: rulePrompt.merchant,
          bucket: rulePrompt.bucket,
          subCategory: rulePrompt.subCategory,
          enabled: true,
          createdAt: new Date().toISOString(),
        },
      ]);
      setRulePrompt(null);
      return;
    }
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
    await loadData();
  };

  const handleSaveRuleForTx = async (tx: Transaction, bucket: BucketCategory) => {
    if (demoMode) {
      setCustomRules((prev) => [
        ...prev,
        {
          id: `demo-rule-${Date.now()}`,
          type: "merchant",
          pattern: tx.merchant,
          bucket,
          subCategory: tx.subcategory || "General",
          enabled: true,
          createdAt: new Date().toISOString(),
        },
      ]);
      await handleUpdate(tx, { primaryCategory: bucket, reviewStatus: "CONFIRMED" });
      return;
    }
    await fetch("/api/rules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "merchant",
        pattern: tx.merchant,
        bucket,
        subCategory: tx.subcategory || "General",
      }),
    });
    await handleUpdate(tx, { primaryCategory: bucket, reviewStatus: "CONFIRMED" });
  };

  const handleToggleRule = async (rule: CategoryRule) => {
    if (demoMode) {
      setCustomRules((prev) =>
        prev.map((r) => (r.id === rule.id ? { ...r, enabled: r.enabled === false } : r))
      );
      return;
    }
    await fetch("/api/rules", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: rule.id, enabled: rule.enabled === false }),
    });
    await loadData();
  };

  const handleDeleteRule = async (id: string) => {
    if (demoMode) {
      setCustomRules((prev) => prev.filter((r) => r.id !== id));
      return;
    }
    await fetch(`/api/rules?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadData();
  };

  const handleAddBudget = async (payload: {
    scope: "overall" | "category" | "subcategory";
    target: string;
    limit: number;
    currency: string;
  }) => {
    if (demoMode) {
      const now = new Date().toISOString();
      setBudgets((prev) => [
        ...prev,
        {
          id: `demo-budget-${Date.now()}`,
          scope: payload.scope,
          target: payload.target,
          limit: payload.limit,
          currency: payload.currency,
          alertThresholdPct: 80,
          createdAt: now,
          updatedAt: now,
        },
      ]);
      return;
    }
    const res = await fetch("/api/budgets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Failed to save budget.");
      return;
    }
    await loadData();
  };

  const handleEditBudget = async (
    id: string,
    payload: { scope: "overall" | "category" | "subcategory"; target: string; limit: number }
  ) => {
    if (demoMode) {
      setBudgets((prev) => prev.map((b) => (b.id === id ? { ...b, ...payload } : b)));
      return;
    }
    await fetch("/api/budgets", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...payload }),
    });
    await loadData();
  };

  const handleDeleteBudget = async (id: string) => {
    if (demoMode) {
      setBudgets((prev) => prev.filter((b) => b.id !== id));
      return;
    }
    await fetch(`/api/budgets?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadData();
  };

  const handleConfirmSuggestion = async (s: RecurringSuggestion) => {
    if (demoMode) {
      const now = new Date().toISOString();
      setCommitments((prev) => [
        ...prev,
        {
          id: `demo-rec-${Date.now()}`,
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
          status: "confirmed",
          source: "detected",
          confidence: s.confidence,
          evidence: s.evidence,
          notes: "",
          createdAt: now,
          updatedAt: now,
        },
      ]);
      setSuggestions((prev) => prev.filter((item) => item.key !== s.key));
      return;
    }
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
    if (demoMode) {
      setSuggestions((prev) => prev.filter((item) => item.key !== key));
      return;
    }
    await fetch("/api/recurring", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "dismiss", key }),
    });
    await loadData();
  };

  const handleAddRecurring = async (payload: {
    name: string;
    amount: number;
    isVariableAmount: boolean;
    transactionType: "EXPENSE" | "INCOME";
    primaryCategory: BucketCategory;
    frequency: RecurrenceFrequency;
    nextDueDate: string;
  }) => {
    if (demoMode) {
      const now = new Date().toISOString();
      setCommitments((prev) => [
        ...prev,
        {
          id: `demo-rec-${Date.now()}`,
          name: payload.name,
          merchant: payload.name,
          amount: payload.amount,
          isVariableAmount: payload.isVariableAmount,
          currency: "PKR",
          transactionType: payload.transactionType,
          primaryCategory: payload.primaryCategory,
          subcategory: payload.transactionType === "INCOME" ? "Salary" : "General",
          frequency: payload.frequency,
          nextDueDate: payload.nextDueDate,
          status: "confirmed",
          source: "manual",
          notes: "",
          createdAt: now,
          updatedAt: now,
        },
      ]);
      return;
    }
    await fetch("/api/recurring", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: payload.name,
        merchant: payload.name,
        amount: payload.amount,
        isVariableAmount: payload.isVariableAmount,
        currency: "PKR",
        transactionType: payload.transactionType,
        primaryCategory: payload.primaryCategory,
        subcategory: payload.transactionType === "INCOME" ? "Salary" : "General",
        frequency: payload.frequency,
        nextDueDate: payload.nextDueDate,
        source: "manual",
      }),
    });
    await loadData();
  };

  const handleToggleCommitment = async (c: RecurringCommitment) => {
    if (demoMode) {
      setCommitments((prev) =>
        prev.map((item) =>
          item.id === c.id
            ? { ...item, status: item.status === "paused" ? "confirmed" : "paused" }
            : item
        )
      );
      return;
    }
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
    if (demoMode) {
      setCommitments((prev) => prev.filter((item) => item.id !== id));
      return;
    }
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
    if (demoMode) {
      const now = new Date().toISOString();
      setTransactions((prev) => [
        {
          id: `demo-manual-${Date.now()}`,
          messageId: `demo-manual-msg-${Date.now()}`,
          merchant: newMerchant.trim(),
          originalMerchant: newMerchant.trim(),
          description: newNotes.trim() || "Manual demo entry",
          amount: parsedAmount,
          currency: newCurrency,
          transactionDate: new Date(newDate).toISOString(),
          transactionType: newType,
          primaryCategory: newCategory,
          subcategory: newSubcategory.trim() || "General",
          confidence: 1,
          reviewStatus: "CONFIRMED",
          duplicateStatus: "UNIQUE",
          originalTransactionId: null,
          notes: newNotes.trim(),
          source: "MANUAL",
          categorizedBy: "manual",
          createdAt: now,
          updatedAt: now,
        },
        ...prev,
      ]);
      setNewAmount("");
      setNewNotes("");
      setShowAddForm(false);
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
        subcategory: newSubcategory.trim() || "General",
        notes: newNotes.trim(),
      }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Failed to add transaction.");
      return;
    }
    setNewAmount("");
    setNewNotes("");
    setShowAddForm(false);
    await loadData();
  };

  const handleDelete = async (id: string) => {
    const target = transactions.find((t) => t.id === id);
    if (demoMode) {
      setTransactions((prev) => prev.filter((t) => t.id !== id));
      return;
    }
    await fetch(`/api/expenses?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (target) {
      setUndoToast({ id: target.id, merchant: target.merchant });
    }
    await loadData();
  };

  const handleUndoDelete = async () => {
    if (!undoToast) return;
    const { id } = undoToast;
    setUndoToast(null);
    await fetch("/api/expenses", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, restore: true }),
    });
    await loadData();
  };

  const handleBulkAction = async (action: "confirm" | "mark_duplicate") => {
    if (selectedIds.size === 0) return;
    if (demoMode) {
      setTransactions((prev) =>
        prev.map((t) =>
          selectedIds.has(t.id)
            ? {
                ...t,
                reviewStatus: action === "confirm" ? "CONFIRMED" : "CONFIRMED_DUPLICATE",
                duplicateStatus: action === "mark_duplicate" ? "CONFIRMED_DUPLICATE" : t.duplicateStatus,
              }
            : t
        )
      );
      setSelectedIds(new Set());
      return;
    }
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
    return filterTransactionsByMonth(transactions, selectedMonth).filter((t) => {
      if (filterBucket !== "All" && t.primaryCategory !== filterBucket) return false;
      if (filterType !== "All" && t.transactionType !== filterType) return false;
      if (filterReview !== "All" && t.reviewStatus !== filterReview) return false;
      if (
        searchQuery.trim() &&
        !`${t.merchant} ${t.description} ${t.subcategory} ${t.notes}`
          .toLowerCase()
          .includes(searchQuery.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [transactions, selectedMonth, filterBucket, filterType, filterReview, searchQuery]);

  const uniqueMerchants = useMemo(
    () => Array.from(new Set(transactions.map((t) => t.merchant))).sort(),
    [transactions]
  );

  const availableMonths = useMemo(() => getAvailableMonths(transactions), [transactions]);
  const insights = useMemo(
    () => computeMonthlyInsights(transactions, budgets, selectedMonth),
    [transactions, budgets, selectedMonth]
  );
  const insightCurrencies = useMemo(() => Object.values(insights.byCurrency), [insights]);
  const activeCurrency = useMemo(() => {
    if (insightCurrencies.length === 0) return selectedCurrency;
    const match = insightCurrencies.find((c) => c.currency === selectedCurrency);
    return match ? match.currency : insightCurrencies[0].currency;
  }, [insightCurrencies, selectedCurrency]);
  const displayedCurrencies = useMemo(
    () => insightCurrencies.filter((c) => c.currency === activeCurrency),
    [insightCurrencies, activeCurrency]
  );

  const handleExportCsv = useCallback(() => {
    const headers = [
      "Date",
      "Merchant",
      "Amount",
      "Currency",
      "Type",
      "Category",
      "Subcategory",
      "Status",
      "Notes",
    ];
    const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = filteredTransactions.map((t) =>
      [
        t.transactionDate.slice(0, 10),
        t.merchant,
        t.amount.toFixed(2),
        t.currency,
        t.transactionType,
        t.primaryCategory,
        t.subcategory,
        t.reviewStatus,
        t.notes,
      ]
        .map(escape)
        .join(",")
    );
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `paisapilot-${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [filteredTransactions, selectedMonth]);

  if (!authChecked && !demoMode) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#f6f7f4] text-xs text-zinc-500">
        Loading PaisaPilot...
      </main>
    );
  }

  if (locked && !demoMode) {
    if (showOwnerLogin) {
      return (
        <LockScreen
          pin={pin}
          pinError={pinError}
          onPinChange={setPin}
          onUnlock={handleUnlock}
          onBack={() => setShowOwnerLogin(false)}
        />
      );
    }
    return (
      <LandingPage
        onStartDemo={enterDemoMode}
        onOpenOwnerLogin={() => setShowOwnerLogin(true)}
      />
    );
  }

  const tabs: { id: DashboardTab; label: string; badge?: number }[] = [
    { id: "overview", label: "Overview" },
    { id: "activity", label: "Activity", badge: filteredTransactions.length },
    { id: "plan", label: "Budgets & Plan" },
    { id: "review", label: "Review Queue", badge: reviewQueue.length },
    { id: "rules", label: "Rules", badge: customRules.length },
  ];

  return (
    <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
      {demoMode && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#12372A] text-white px-4 py-2.5 text-xs shadow-sm">
          <span>
            <strong>Interactive Demo Mode</strong> — Explore sample nested-email transactions,
            PKR/USD switching, and the What-If simulator.
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                exitDemoMode();
                setShowOwnerLogin(true);
              }}
              className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white font-medium transition"
            >
              Owner Login
            </button>
            <button
              type="button"
              onClick={exitDemoMode}
              className="px-2.5 py-1 rounded-lg bg-white text-[#12372A] font-semibold hover:bg-emerald-50 transition"
            >
              Exit Demo
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#e5e8e3] pb-5">
        <div>
          <div className="flex items-center gap-3">
            <PaisaPilotLogo className="w-9 h-9" />
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#111814]">PaisaPilot</h1>
              <p className="text-xs text-emerald-700 font-medium">Your money. Your direction.</p>
            </div>
          </div>
          <p className="text-xs text-zinc-600 mt-1.5">
            Smart personal finance — Needs, Wants, Savings, Refunds &amp; Transfers
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="inline-flex items-center gap-1.5 bg-white hover:bg-zinc-50 border border-[#e5e8e3] text-zinc-600 text-xs px-2.5 py-2 rounded-lg transition"
            title="Open Command Palette (Ctrl+K)"
          >
            <Command className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Quick Jump</span>
            <kbd className="text-[10px] bg-[#f6f7f4] border border-[#e5e8e3] px-1 rounded">
              Ctrl+K
            </kbd>
          </button>

          <label className="flex items-center gap-2 text-xs bg-white border border-[#e5e8e3] text-[#111814] px-3 py-2 rounded-lg cursor-pointer">
            <input
              type="checkbox"
              checked={autoSync}
              onChange={(e) => setAutoSync(e.target.checked)}
              className="accent-emerald-600"
            />
            Auto-sync (5m)
          </label>

          <button
            type="button"
            onClick={() => setShowAddForm(!showAddForm)}
            className="bg-white hover:bg-zinc-50 border border-[#e5e8e3] text-[#111814] text-xs font-medium px-3 py-2 rounded-lg transition"
          >
            {showAddForm ? "Cancel" : "+ Add Transaction"}
          </button>

          <button
            type="button"
            onClick={() => handleSync(true)}
            disabled={syncing}
            className="bg-white hover:bg-zinc-50 border border-[#e5e8e3] text-[#111814] disabled:opacity-50 text-xs font-medium px-3 py-2 rounded-lg transition"
          >
            Full Resync (30d)
          </button>

          <button
            type="button"
            onClick={() => handleSync(false)}
            disabled={syncing}
            className="flex items-center gap-2 bg-[#12372A] hover:bg-emerald-900 disabled:opacity-50 text-white text-xs font-medium px-3.5 py-2 rounded-lg transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Syncing..." : "Sync Gmail"}
          </button>

          <button
            type="button"
            onClick={handleLock}
            className="bg-white hover:bg-zinc-50 border border-[#e5e8e3] text-[#111814] text-xs font-medium px-3 py-2 rounded-lg transition"
          >
            Lock
          </button>
        </div>
      </header>

      {/* Tabbed Navigation + Month Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="flex flex-wrap items-center gap-1.5 bg-white border border-[#e5e8e3] p-1 rounded-xl shadow-sm">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                  active
                    ? "bg-[#12372A] text-white shadow-sm"
                    : "text-zinc-600 hover:text-[#111814] hover:bg-[#f6f7f4]"
                }`}
              >
                <span>{tab.label}</span>
                {typeof tab.badge === "number" && tab.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-semibold ${
                      active
                        ? "bg-white/20 text-white"
                        : tab.id === "review"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-zinc-100 text-zinc-700"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex flex-wrap items-center gap-3">
          {insightCurrencies.length > 0 && (
            <div className="flex items-center gap-1 bg-white border border-[#e5e8e3] p-1 rounded-lg shadow-sm">
              {insightCurrencies.map((c) => {
                const isSelected = c.currency === activeCurrency;
                return (
                  <button
                    key={c.currency}
                    type="button"
                    onClick={() => setSelectedCurrency(c.currency)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition ${
                      isSelected
                        ? "bg-[#12372A] text-white"
                        : "text-zinc-600 hover:text-[#111814] hover:bg-[#f6f7f4]"
                    }`}
                  >
                    {c.currency}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center gap-2">
            <span className="text-xs text-zinc-600 font-medium">Month:</span>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-white border border-[#e5e8e3] text-[#111814] rounded-lg px-3 py-1.5 text-xs font-medium shadow-sm"
            >
              <option value="ALL">All Months</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Manual Transaction Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddManual}
          className="rounded-2xl border border-[#e5e8e3] bg-white shadow-sm p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label className="block text-xs text-zinc-600 mb-1">Title / Merchant</label>
            <input
              type="text"
              value={newMerchant}
              onChange={(e) => setNewMerchant(e.target.value)}
              className="w-full bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-3 py-1.5 text-xs"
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
              className="w-full bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-3 py-1.5 text-xs"
              required
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-600 mb-1">Currency &amp; Date</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newCurrency}
                onChange={(e) => setNewCurrency(e.target.value.toUpperCase())}
                className="w-20 bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-2.5 py-1.5 text-xs"
              />
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="flex-1 bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-zinc-600 mb-1">Type &amp; Bucket</label>
            <div className="flex gap-2">
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as TransactionType)}
                className="flex-1 bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-2 py-1.5 text-xs"
              >
                <option value="INCOME">INCOME</option>
                <option value="EXPENSE">EXPENSE</option>
                <option value="TRANSFER">TRANSFER</option>
                <option value="INVESTMENT">INVESTMENT</option>
              </select>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as BucketCategory)}
                className="flex-1 bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-2 py-1.5 text-xs"
              >
                <option value="Needs">Needs</option>
                <option value="Wants">Wants</option>
                <option value="Savings">Savings</option>
                <option value="Uncategorized">Uncategorized</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs text-zinc-600 mb-1">Subcategory</label>
            <input
              type="text"
              value={newSubcategory}
              onChange={(e) => setNewSubcategory(e.target.value)}
              placeholder="e.g. Salary, Groceries"
              className="w-full bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-3 py-1.5 text-xs"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-xs text-zinc-600 mb-1">Notes (Optional)</label>
            <input
              type="text"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Optional note..."
              className="w-full bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-3 py-1.5 text-xs"
            />
          </div>
          <button
            type="submit"
            className="bg-[#12372A] hover:bg-emerald-900 text-white text-xs font-medium px-4 py-2 rounded-lg transition"
          >
            Save Transaction
          </button>
        </form>
      )}

      {/* Rule Learning Prompt */}
      {rulePrompt && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs px-4 py-3 rounded-xl">
          <span>
            Always categorize <strong>{rulePrompt.merchant}</strong> as{" "}
            <strong>
              {rulePrompt.bucket} → {rulePrompt.subCategory}
            </strong>
            ?
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSaveRuleFromPrompt}
              className="bg-[#12372A] hover:bg-emerald-900 text-white text-xs px-3 py-1.5 rounded-lg font-medium"
            >
              Save Rule
            </button>
            <button
              type="button"
              onClick={() => setRulePrompt(null)}
              className="bg-white border border-emerald-200 hover:bg-emerald-100 text-emerald-900 text-xs px-3 py-1.5 rounded-lg"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Error / Sync Status */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 text-xs px-4 py-3 rounded-xl font-medium">
          {error}
        </div>
      )}

      {syncStatus && (
        <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-600 bg-white border border-[#e5e8e3] shadow-sm rounded-xl px-4 py-2.5">
          <span className="flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-emerald-700" />
            Last sync:{" "}
            {syncStatus.lastSyncedAt
              ? new Date(syncStatus.lastSyncedAt).toLocaleString()
              : "Never"}
          </span>
          <span className="flex items-center gap-1.5">
            <Wallet className="w-3.5 h-3.5 text-zinc-500" />
            Total active: {transactions.length}
          </span>
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-sky-700" />
            Last new: {syncStatus.lastNewCount} · Duplicates skipped:{" "}
            {syncStatus.lastSkippedDuplicates}
          </span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
            Needs review: {reviewQueue.length}
          </span>
        </div>
      )}

      {/* TAB: OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {displayedCurrencies.map((ins) => {
            const cur = ins.totals;
            return (
              <section key={cur.currency} className="space-y-5">
                {/* Spending Alerts */}
                {ins.alerts.length > 0 && (
                  <div className="space-y-2">
                    {ins.alerts.map((al) => (
                      <div
                        key={al.id}
                        className={`flex items-center gap-2 text-xs px-4 py-2.5 rounded-xl border font-medium ${
                          al.severity === "critical"
                            ? "bg-red-50 border-red-200 text-red-800"
                            : "bg-amber-50 border-amber-200 text-amber-900"
                        }`}
                      >
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{al.message}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Centerpiece Hero + Key Metrics */}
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
                        {cur.currency}{" "}
                        {ins.monthlySurplus.toLocaleString(undefined, { minimumFractionDigits: 2 })}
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

                {/* Interactive 50/30/20 Bucket Breakdown + What-If Simulator */}
                <BucketBreakdown
                  currency={cur.currency}
                  income={cur.income}
                  byBucket={cur.byBucket}
                  monthlySurplus={ins.monthlySurplus}
                  filterBucket={filterBucket}
                  onToggleBucket={(bucket) => {
                    setFilterBucket(filterBucket === bucket ? "All" : bucket);
                    setActiveTab("activity");
                  }}
                />

                {/* Interactive Top Merchants */}
                <TopMerchantsCard
                  currency={cur.currency}
                  merchants={ins.merchants}
                  transactions={filterTransactionsByMonth(
                    transactions.filter(
                      (t) => !t.deletedAt && t.duplicateStatus !== "CONFIRMED_DUPLICATE"
                    ),
                    selectedMonth
                  )}
                  merchantSort={merchantSort}
                  onChangeSort={setMerchantSort}
                  onSelectMerchant={(merchant) => {
                    setSearchQuery(merchant);
                    setActiveTab("activity");
                  }}
                  onInspectTransaction={setInspectedTx}
                />
              </section>
            );
          })}

          {/* Interactive 6-Month Trend Chart */}
          <TrendChart
            trend={insights.trend}
            selectedMonth={selectedMonth}
            onSelectMonth={setSelectedMonth}
          />
        </div>
      )}

      {/* TAB: ACTIVITY */}
      {activeTab === "activity" && (
        <ActivityTable
          transactions={filteredTransactions}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          filterBucket={filterBucket}
          onFilterBucketChange={setFilterBucket}
          filterType={filterType}
          onFilterTypeChange={setFilterType}
          filterReview={filterReview}
          onFilterReviewChange={setFilterReview}
          selectedIds={selectedIds}
          onSelectedIdsChange={setSelectedIds}
          onBulkAction={handleBulkAction}
          onInspect={setInspectedTx}
          onDelete={handleDelete}
          onExportCsv={handleExportCsv}
          onClearFilters={() => {
            setSearchQuery("");
            setFilterBucket("All");
            setFilterType("All");
            setFilterReview("All");
          }}
        />
      )}

      {/* TAB: BUDGETS & PLAN */}
      {activeTab === "plan" && (
        <div className="space-y-6">
          {displayedCurrencies.map((ins) => (
            <BudgetManager
              key={ins.totals.currency}
              currency={ins.totals.currency}
              budgets={ins.budgets}
              onAddBudget={handleAddBudget}
              onEditBudget={handleEditBudget}
              onDeleteBudget={handleDeleteBudget}
            />
          ))}
          <RecurringManager
            commitments={commitments}
            suggestions={suggestions}
            upcoming={upcoming}
            forecasts={forecasts}
            onConfirmSuggestion={handleConfirmSuggestion}
            onDismissSuggestion={handleDismissSuggestion}
            onAddRecurring={handleAddRecurring}
            onToggleCommitment={handleToggleCommitment}
            onDeleteCommitment={handleDeleteCommitment}
          />
        </div>
      )}

      {/* TAB: REVIEW QUEUE */}
      {activeTab === "review" && (
        <ReviewQueue
          items={reviewQueue}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
          onSaveRuleForTx={handleSaveRuleForTx}
          onInspect={setInspectedTx}
        />
      )}

      {/* TAB: RULES */}
      {activeTab === "rules" && (
        <RulesManager
          rules={customRules}
          onToggleRule={handleToggleRule}
          onDeleteRule={handleDeleteRule}
        />
      )}

      {/* Slide-Over Transaction Detail & Edit Drawer */}
      <TransactionDrawer
        transaction={inspectedTx}
        onClose={() => setInspectedTx(null)}
        onSave={handleUpdate}
        onDelete={handleDelete}
        onCreateRule={async (tx) => {
          await handleSaveRuleForTx(tx, tx.primaryCategory);
          setInspectedTx(null);
        }}
      />

      {/* Command Palette (Ctrl+K) */}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        merchants={uniqueMerchants}
        onNavigateTab={setActiveTab}
        onSelectMerchant={(merchant) => {
          setSearchQuery(merchant);
          setActiveTab("activity");
        }}
        onTriggerSync={() => handleSync(false)}
        onToggleAddForm={() => setShowAddForm(true)}
        onExportCsv={handleExportCsv}
      />

      {/* Undo Delete Toast */}
      {undoToast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-3 bg-[#111814] text-white text-xs px-4 py-3 rounded-xl shadow-xl">
          <span>
            Deleted <strong>{undoToast.merchant}</strong>
          </span>
          <button
            type="button"
            onClick={handleUndoDelete}
            className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Undo
          </button>
          <button
            type="button"
            onClick={() => setUndoToast(null)}
            className="text-zinc-400 hover:text-white ml-1"
            aria-label="Dismiss toast"
          >
            ×
          </button>
        </div>
      )}
    </main>
  );
}
