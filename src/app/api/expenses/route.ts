import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { calculateFinancialSummary } from "@/lib/calculations";
import { readStore, writeStore } from "@/lib/storage";
import {
  AuditEntry,
  BucketCategory,
  DuplicateStatus,
  ReviewStatus,
  Transaction,
  TransactionType,
} from "@/lib/types";

export async function GET(req: NextRequest) {
  const authErr = requireAuth(req);
  if (authErr) return authErr;
  const store = await readStore();
  const active = store.transactions
    .filter((t) => !t.deletedAt)
    .sort(
      (a, b) =>
        new Date(b.transactionDate).getTime() - new Date(a.transactionDate).getTime()
    );

  const summary = calculateFinancialSummary(store.transactions);

  return NextResponse.json({
    expenses: active,
    transactions: active,
    summary,
    syncStatus: store.syncStatus,
    customRules: store.customRules,
    userAccounts: store.userAccounts,
    budgets: store.budgets || [],
    recurringCommitments: store.recurringCommitments || [],
  });
}

export async function PATCH(req: NextRequest) {
  const authErr = requireAuth(req);
  if (authErr) return authErr;
  const body = await req.json();
  const {
    id,
    merchant,
    amount,
    currency,
    transactionDate,
    transactionType,
    primaryCategory,
    bucket,
    subcategory,
    subCategory,
    notes,
    reviewStatus,
    duplicateStatus,
    restore,
  } = body as {
    id: string;
    merchant?: string;
    amount?: number;
    currency?: string;
    transactionDate?: string;
    transactionType?: TransactionType;
    primaryCategory?: BucketCategory;
    bucket?: BucketCategory;
    subcategory?: string;
    subCategory?: string;
    notes?: string;
    reviewStatus?: ReviewStatus;
    duplicateStatus?: DuplicateStatus;
    restore?: boolean;
  };

  if (!id) {
    return NextResponse.json({ error: "Transaction id is required" }, { status: 400 });
  }

  const store = await readStore();
  const idx = store.transactions.findIndex((t) => t.id === id);
  if (idx === -1) {
    return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
  }

  const tx = store.transactions[idx];
  const now = new Date().toISOString();
  const audit: AuditEntry[] = tx.auditLog ? [...tx.auditLog] : [];

  const recordChange = (field: string, oldVal: unknown, newVal: unknown) => {
    if (oldVal !== newVal) {
      audit.push({
        timestamp: now,
        field,
        oldValue: String(oldVal ?? ""),
        newValue: String(newVal ?? ""),
      });
    }
  };

  if (restore) {
    recordChange("deletedAt", tx.deletedAt, null);
    tx.deletedAt = null;
  }
  if (typeof merchant === "string" && merchant.trim()) {
    recordChange("merchant", tx.merchant, merchant.trim());
    tx.merchant = merchant.trim();
  }
  if (typeof amount === "number" && !isNaN(amount) && amount >= 0) {
    recordChange("amount", tx.amount, amount);
    tx.amount = amount;
  }
  if (typeof currency === "string" && currency.trim()) {
    recordChange("currency", tx.currency, currency.trim().toUpperCase());
    tx.currency = currency.trim().toUpperCase();
  }
  if (typeof transactionDate === "string" && !isNaN(Date.parse(transactionDate))) {
    recordChange("transactionDate", tx.transactionDate, transactionDate);
    tx.transactionDate = transactionDate;
  }
  if (transactionType) {
    recordChange("transactionType", tx.transactionType, transactionType);
    tx.transactionType = transactionType;
  }

  const nextCategory = primaryCategory || bucket;
  if (nextCategory) {
    recordChange("primaryCategory", tx.primaryCategory, nextCategory);
    tx.primaryCategory = nextCategory;
  }

  const nextSub = subcategory || subCategory;
  if (typeof nextSub === "string" && nextSub.trim()) {
    recordChange("subcategory", tx.subcategory, nextSub.trim());
    tx.subcategory = nextSub.trim();
  }
  if (typeof notes === "string") {
    recordChange("notes", tx.notes, notes);
    tx.notes = notes;
  }
  if (reviewStatus) {
    recordChange("reviewStatus", tx.reviewStatus, reviewStatus);
    tx.reviewStatus = reviewStatus;
  }
  if (duplicateStatus) {
    recordChange("duplicateStatus", tx.duplicateStatus, duplicateStatus);
    tx.duplicateStatus = duplicateStatus;
  }

  tx.categorizedBy = "manual";
  tx.auditLog = audit;
  tx.updatedAt = now;

  await writeStore(store);
  return NextResponse.json({ expense: tx, transaction: tx });
}

export async function POST(req: NextRequest) {
  const authErr = requireAuth(req);
  if (authErr) return authErr;
  // Bulk actions
  const body = await req.json();
  const { ids, action, primaryCategory, subcategory } = body as {
    ids: string[];
    action: "categorize" | "confirm" | "mark_duplicate";
    primaryCategory?: BucketCategory;
    subcategory?: string;
  };

  if (!Array.isArray(ids) || ids.length === 0) {
    return NextResponse.json({ error: "ids array is required" }, { status: 400 });
  }

  const store = await readStore();
  const now = new Date().toISOString();
  const idSet = new Set(ids);
  let updatedCount = 0;

  for (const tx of store.transactions) {
    if (!idSet.has(tx.id)) continue;
    updatedCount++;
    if (action === "categorize" && primaryCategory) {
      tx.primaryCategory = primaryCategory;
      if (subcategory) tx.subcategory = subcategory;
      tx.categorizedBy = "manual";
      tx.reviewStatus = "CONFIRMED";
    } else if (action === "confirm") {
      tx.reviewStatus = "CONFIRMED";
      if (tx.duplicateStatus === "POSSIBLE_DUPLICATE") {
        tx.duplicateStatus = "UNIQUE";
      }
    } else if (action === "mark_duplicate") {
      tx.duplicateStatus = "CONFIRMED_DUPLICATE";
      tx.reviewStatus = "CONFIRMED_DUPLICATE";
    }
    tx.updatedAt = now;
  }

  await writeStore(store);
  return NextResponse.json({ updatedCount });
}

export async function PUT(req: NextRequest) {
  const authErr = requireAuth(req);
  if (authErr) return authErr;

  const body = await req.json().catch(() => ({}));
  const {
    merchant,
    description,
    amount,
    currency,
    transactionDate,
    transactionType,
    primaryCategory,
    subcategory,
    notes,
  } = body as {
    merchant?: string;
    description?: string;
    amount?: number;
    currency?: string;
    transactionDate?: string;
    transactionType?: TransactionType;
    primaryCategory?: BucketCategory;
    subcategory?: string;
    notes?: string;
  };

  if (!merchant?.trim() || typeof amount !== "number" || isNaN(amount) || amount <= 0) {
    return NextResponse.json(
      { error: "Valid merchant/source and positive amount are required" },
      { status: 400 }
    );
  }

  const now = new Date().toISOString();
  const tx: Transaction = {
    id: crypto.randomUUID(),
    messageId: `manual-${crypto.randomUUID()}`,
    merchant: merchant.trim(),
    originalMerchant: merchant.trim(),
    description: description?.trim() || merchant.trim(),
    amount,
    currency: (currency || "PKR").trim().toUpperCase(),
    transactionDate:
      transactionDate && !isNaN(Date.parse(transactionDate))
        ? new Date(transactionDate).toISOString()
        : now,
    transactionType: transactionType || "INCOME",
    primaryCategory: primaryCategory || "Uncategorized",
    subcategory: subcategory?.trim() || "Salary",
    confidence: 1.0,
    classificationConfidence: 1.0,
    merchantConfidence: 1.0,
    reviewStatus: "CONFIRMED",
    duplicateStatus: "UNIQUE",
    originalTransactionId: null,
    notes: notes?.trim() || "",
    source: "MANUAL",
    categorizedBy: "manual",
    deletedAt: null,
    auditLog: [],
    createdAt: now,
    updatedAt: now,
  };

  const store = await readStore();
  store.transactions.push(tx);
  await writeStore(store);

  return NextResponse.json({ transaction: tx }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const authErr = requireAuth(req);
  if (authErr) return authErr;
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");

  if (!id) {
    return NextResponse.json({ error: "Transaction id is required" }, { status: 400 });
  }

  const store = await readStore();
  const idx = store.transactions.findIndex((t) => t.id === id);
  if (idx === -1) {
    return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
  }

  // Soft delete so it can be restored if needed
  store.transactions[idx].deletedAt = new Date().toISOString();
  store.transactions[idx].updatedAt = new Date().toISOString();
  await writeStore(store);

  return NextResponse.json({ ok: true });
}
