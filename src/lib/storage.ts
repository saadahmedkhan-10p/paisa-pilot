import fs from "fs/promises";
import path from "path";
import { StoreData, Transaction } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "expenses.json");
const REDIS_STORE_KEY = "paisapilot:store";

export const CURRENT_STORE_VERSION = 2;

function getRedisConfig(): { url: string; token: string } | null {
  const url = (
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    ""
  ).trim().replace(/\/+$/, "");
  const token = (
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    ""
  ).trim();
  if (!url || !token) return null;
  return { url, token };
}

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
  const redis = getRedisConfig();
  if (redis) {
    const res = await fetch(`${redis.url}/get/${encodeURIComponent(REDIS_STORE_KEY)}`, {
      headers: { Authorization: `Bearer ${redis.token}` },
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`Cloud storage read failed (HTTP ${res.status})`);
    }
    const payload = (await res.json()) as { result?: string | null };
    if (!payload.result) {
      return createDefaultStore();
    }
    const parsed = JSON.parse(payload.result) as Record<string, unknown>;
    if (parsed.version === CURRENT_STORE_VERSION && Array.isArray(parsed.transactions)) {
      return parsed as unknown as StoreData;
    }
    const migrated = migrateV1ToV2(parsed);
    await writeStore(migrated);
    return migrated;
  }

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
  const redis = getRedisConfig();
  if (redis) {
    writeQueue = writeQueue.then(async () => {
      const res = await fetch(`${redis.url}/set/${encodeURIComponent(REDIS_STORE_KEY)}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${redis.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        throw new Error(`Cloud storage write failed (HTTP ${res.status})`);
      }
    });
    return writeQueue;
  }

  writeQueue = writeQueue.then(async () => {
    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      const tmpFile = path.join(DATA_DIR, `expenses.${Date.now()}.tmp.json`);
      await fs.writeFile(tmpFile, JSON.stringify(data, null, 2), "utf-8");
      await fs.rename(tmpFile, DATA_FILE);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === "EROFS" || code === "EACCES" || code === "EPERM") {
        throw new Error(
          "Server filesystem is read-only. Configure UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN (or Vercel KV) for cloud persistence."
        );
      }
      throw err;
    }
  });
  return writeQueue;
}
