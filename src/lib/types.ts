export type BucketCategory = "Needs" | "Wants" | "Savings" | "Uncategorized";

export type TransactionType =
  | "INCOME"
  | "EXPENSE"
  | "TRANSFER"
  | "INVESTMENT"
  | "REFUND"
  | "REVERSAL"
  | "UNKNOWN";

export type ReviewStatus =
  | "AUTO_CLASSIFIED"
  | "NEEDS_REVIEW"
  | "CONFIRMED"
  | "POSSIBLE_DUPLICATE"
  | "CONFIRMED_DUPLICATE";

export type DuplicateStatus =
  | "UNIQUE"
  | "POSSIBLE_DUPLICATE"
  | "CONFIRMED_DUPLICATE";

export interface AuditEntry {
  timestamp: string;
  field: string;
  oldValue: string;
  newValue: string;
  reason?: string;
}

export interface Transaction {
  id: string;
  messageId: string;
  transactionReference?: string;
  accountIdentifier?: string;
  merchant: string;
  originalMerchant: string;
  description: string;
  amount: number;
  currency: string;
  transactionDate: string; // ISO string
  transactionType: TransactionType;
  primaryCategory: BucketCategory;
  subcategory: string;
  /** Category classification confidence (0.0 to 1.0) */
  confidence: number;
  classificationConfidence?: number;
  merchantConfidence?: number;
  reviewStatus: ReviewStatus;
  reviewReasons?: string[];
  reviewReason?: string;
  duplicateStatus: DuplicateStatus;
  originalTransactionId: string | null;
  notes: string;
  lineItems?: string;
  source: "GMAIL" | "MANUAL";
  categorizedBy: "user_rule" | "builtin_rule" | "context" | "ai" | "manual" | "fallback";
  emailSubject?: string;
  deletedAt?: string | null;
  auditLog?: AuditEntry[];
  createdAt: string;
  updatedAt: string;
}

// Backward-compatible alias
export type Expense = Transaction;

export interface CategoryRule {
  id: string;
  type: "merchant" | "keyword";
  pattern: string;
  transactionType?: TransactionType;
  bucket: BucketCategory;
  subCategory: string;
  enabled?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface SyncStatus {
  lastSyncedAt: string | null;
  lastScannedCount: number;
  lastExtractedCount: number;
  lastFailedExtractionCount?: number;
  lastIgnoredNonTransactionCount?: number;
  lastNewCount: number;
  lastSkippedDuplicates: number;
  lastNeedsReviewCount: number;
  totalSynced: number;
  lastError: string | null;
}

export interface BudgetConfig {
  id: string;
  scope: "overall" | "category" | "subcategory";
  target: string; // "overall", "Needs", "Wants", "Groceries", etc.
  limit: number;
  currency: string;
  alertThresholdPct?: number; // default 80
  createdAt: string;
  updatedAt: string;
}

export type RecurrenceFrequency = "weekly" | "biweekly" | "monthly" | "quarterly" | "yearly";

export type RecurringCommitmentStatus = "confirmed" | "paused" | "dismissed";

export interface RecurringEvidence {
  matchCount: number;
  observedFrequency: RecurrenceFrequency;
  amountConsistency: number; // 0.0 to 1.0
}

export interface RecurringCommitment {
  id: string;
  name: string;
  merchant: string;
  amount: number;
  isVariableAmount: boolean;
  currency: string;
  transactionType: "EXPENSE" | "INCOME";
  primaryCategory: BucketCategory;
  subcategory: string;
  frequency: RecurrenceFrequency;
  nextDueDate: string; // ISO string
  status: RecurringCommitmentStatus;
  source: "detected" | "manual";
  confidence?: number;
  evidence?: RecurringEvidence;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoreData {
  version: number;
  transactions: Transaction[];
  customRules: CategoryRule[];
  userAccounts: string[];
  budgets?: BudgetConfig[];
  recurringCommitments?: RecurringCommitment[];
  dismissedRecurringKeys?: string[];
  syncStatus: SyncStatus;
}
