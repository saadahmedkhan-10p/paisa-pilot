import fs from "fs/promises";
import path from "path";
import { StoreData, Transaction } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "expenses.json");

export const CURRENT_STORE_VERSION = 2;

export function createDefaultStore(): StoreData {
  return {
    version: CURRENT_STORE_VERSION,
    transactions: [],
    customRules: [],
    userAccounts: [],
    budgets: [],
    recurringCommitments: [],
    dismissedRecurringKeys: [],
    syncStatus: {
      lastSyncedAt: null,
      lastScannedCount: 0,
      lastExtractedCount: 0,
      lastNewCount: 0,
      lastSkippedDuplicates: 0,
      lastNeedsReviewCount: 0,
      totalSynced: 0,
      lastError: null,
    },
  };
}

// Simple in-process write queue to serialize concurrent writes
let writeQueue: Promise<void> = Promise.resolve();

interface LegacyExpense {
  id: string;
  messageId: string;
  date?: string;
  merchant: string;
  description?: string;
  amount: number;
  currency?: string;
  bucket?: string;
  subCategory?: string;
  source?: string;
  categorizedBy?: string;
  emailSubject?: string;
}

function migrateV1ToV2(rawObj: Record<string, unknown>): StoreData {
  const now = new Date().toISOString();
  const legacyExpenses = Array.isArray(rawObj.expenses)
    ? (rawObj.expenses as LegacyExpense[])
    : [];

  const transactions: Transaction[] = legacyExpenses.map((e) => {
    const bucket = (["Needs", "Wants", "Savings", "Uncategorized"].includes(e.bucket || "")
      ? e.bucket
      : "Uncategorized") as Transaction["primaryCategory"];

    return {
      id: e.id || crypto.randomUUID(),
      messageId: e.messageId || `migrated-${crypto.randomUUID()}`,
      merchant: e.merchant || "Unknown",
      originalMerchant: e.merchant || "Unknown",
      description: e.description || "",
      amount: typeof e.amount === "number" ? e.amount : 0,
      currency: e.currency || "PKR",
      transactionDate: e.date || now,
      transactionType: "EXPENSE",
      primaryCategory: bucket,
      subcategory: e.subCategory || "General",
      confidence: bucket === "Uncategorized" ? 0.3 : 0.85,
      reviewStatus: bucket === "Uncategorized" ? "NEEDS_REVIEW" : "AUTO_CLASSIFIED",
      duplicateStatus: "UNIQUE",
      originalTransactionId: null,
      notes: "",
      source: e.source === "manual" ? "MANUAL" : "GMAIL",
      categorizedBy: e.categorizedBy === "ai" ? "ai" : e.categorizedBy === "manual" ? "manual" : "builtin_rule",
      emailSubject: e.emailSubject,
      deletedAt: null,
      auditLog: [],
      createdAt: e.date || now,
      updatedAt: now,
    };
  });

  const legacySync = (rawObj.syncStatus || {}) as Record<string, unknown>;

  return {
    version: CURRENT_STORE_VERSION,
    transactions,
    customRules: [],
    userAccounts: [],
    syncStatus: {
      lastSyncedAt: typeof legacySync.lastSyncedAt === "string" ? legacySync.lastSyncedAt : null,
      lastScannedCount: 0,
      lastExtractedCount: 0,
      lastNewCount: 0,
      lastSkippedDuplicates: 0,
      lastNeedsReviewCount: transactions.filter((t) => t.reviewStatus === "NEEDS_REVIEW").length,
      totalSynced: transactions.length,
      lastError: typeof legacySync.lastError === "string" ? legacySync.lastError : null,
    },
  };
}

export async function readStore(): Promise<StoreData> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    const parsed = JSON.parse(raw) as Record<string, unknown>;

    if (parsed.version === CURRENT_STORE_VERSION && Array.isArray(parsed.transactions)) {
      return parsed as unknown as StoreData;
    }

    // Migrate v1 -> v2 with backup
    const backupFile = path.join(DATA_DIR, `expenses.v1.backup.${Date.now()}.json`);
    await fs.writeFile(backupFile, raw, "utf-8");
    const migrated = migrateV1ToV2(parsed);
    await writeStore(migrated);
    return migrated;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "ENOENT") {
      return createDefaultStore();
    }
    // Malformed JSON: back up corrupt file and return default store
    try {
      const corruptRaw = await fs.readFile(DATA_FILE, "utf-8");
      await fs.writeFile(
        path.join(DATA_DIR, `expenses.corrupt.${Date.now()}.json`),
        corruptRaw,
        "utf-8"
      );
    } catch {
      // ignore
    }
    return createDefaultStore();
  }
}

export async function writeStore(data: StoreData): Promise<void> {
  writeQueue = writeQueue.then(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmpFile = path.join(DATA_DIR, `expenses.${Date.now()}.tmp.json`);
    await fs.writeFile(tmpFile, JSON.stringify(data, null, 2), "utf-8");
    await fs.rename(tmpFile, DATA_FILE);
  });
  return writeQueue;
}
