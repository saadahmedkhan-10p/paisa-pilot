import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import { classifyTransaction } from "./categorizer";
import { detectDuplicate } from "./duplicates";
import { extractTransactionFromEmail, isIgnoredStatusNotification } from "./extractor";
import { findOriginalTransactionForRefund } from "./refunds";
import { CategoryRule, Transaction } from "./types";

let isSyncRunning = false;

export function isGmailSyncInProgress(): boolean {
  return isSyncRunning;
}

export interface SyncRunResult {
  newTransactions: Transaction[];
  scannedCount: number;
  extractedCount: number;
  failedExtractionCount: number;
  ignoredNonTransactionCount: number;
  skippedDuplicates: number;
  needsReviewCount: number;
}

async function connectWithRetry(client: ImapFlow, maxRetries = 2): Promise<void> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      await client.connect();
      return;
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}

export async function syncGmailExpenses(
  existingTransactions: Transaction[],
  customRules: CategoryRule[],
  userAccounts: string[],
  options: { lastSyncedAt?: string | null; fullResync?: boolean; daysBack?: number } = {}
): Promise<SyncRunResult> {
  if (isSyncRunning) {
    throw new Error("Gmail sync is already in progress.");
  }

  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;

  if (!user || !pass) {
    throw new Error("GMAIL_USER and GMAIL_APP_PASSWORD must be configured in .env.local");
  }

  isSyncRunning = true;
  try {
    const client = new ImapFlow({
      host: "imap.gmail.com",
      port: 993,
      secure: true,
      auth: { user, pass },
      logger: false,
    });

    const newTransactions: Transaction[] = [];
    const allKnown = [...existingTransactions];
    let scannedCount = 0;
    let extractedCount = 0;
    let failedExtractionCount = 0;
    let ignoredNonTransactionCount = 0;
    let skippedDuplicates = 0;
    let needsReviewCount = 0;

    await connectWithRetry(client, 2);
    try {
      const lock = await client.getMailboxLock("INBOX");
      try {
        const sinceDate = new Date();
        if (!options.fullResync && options.lastSyncedAt) {
          // Incremental sync: look back 1 day before lastSyncedAt to avoid timezone/boundary misses
          const last = new Date(options.lastSyncedAt);
          last.setDate(last.getDate() - 1);
          sinceDate.setTime(last.getTime());
        } else {
          sinceDate.setDate(sinceDate.getDate() - (options.daysBack || 30));
        }

        const uids = await client.search({ since: sinceDate });
        if (!uids || uids.length === 0) {
          return {
            newTransactions: [],
            scannedCount: 0,
            extractedCount: 0,
            failedExtractionCount: 0,
            ignoredNonTransactionCount: 0,
            skippedDuplicates: 0,
            needsReviewCount: 0,
          };
        }

        const recentUids = options.fullResync ? uids.slice(-200) : uids.slice(-100);

        for await (const msg of client.fetch(recentUids, { source: true, uid: true })) {
          scannedCount++;
          if (!msg.source) continue;

          const parsed = await simpleParser(msg.source);
          const messageId = parsed.messageId || `uid-${msg.uid}`;

          const subject = parsed.subject || "";
          const from = parsed.from?.text || "";
          const plainText = parsed.text || "";
          const htmlText = typeof parsed.html === "string" ? parsed.html : "";

          const extracted = extractTransactionFromEmail(subject, plainText, htmlText, from);
          if (!extracted) {
            if (isIgnoredStatusNotification(subject, plainText || htmlText, from)) {
              ignoredNonTransactionCount++;
            } else {
              failedExtractionCount++;
            }
            continue;
          }
          extractedCount++;

          const txDate = (parsed.date || new Date()).toISOString();

          const dupCheck = detectDuplicate(
            {
              messageId,
              transactionReference: extracted.transactionReference,
              merchant: extracted.merchant,
              amount: extracted.amount,
              currency: extracted.currency,
              transactionDate: txDate,
            },
            allKnown
          );

          if (dupCheck.duplicateStatus === "CONFIRMED_DUPLICATE") {
            skippedDuplicates++;
            continue;
          }

          const classification = await classifyTransaction(
            extracted.merchant,
            extracted.description,
            customRules,
            userAccounts,
            0.7,
            extracted.lineItems
          );

          let originalTransactionId: string | null = null;
          if (
            classification.transactionType === "REFUND" ||
            classification.transactionType === "REVERSAL"
          ) {
            const orig = findOriginalTransactionForRefund(
              {
                transactionReference: extracted.transactionReference,
                merchant: extracted.merchant,
                amount: extracted.amount,
                currency: extracted.currency,
                transactionDate: txDate,
              },
              allKnown
            );
            if (orig) originalTransactionId = orig.id;
          }

          const reviewReasons: string[] = [];
          if (extracted.uncertainAmount) reviewReasons.push("Transaction amount extraction is uncertain.");
          if (extracted.uncertainMerchant) reviewReasons.push("Merchant could not be identified.");
          if (dupCheck.duplicateStatus === "POSSIBLE_DUPLICATE") {
            reviewReasons.push("Possible duplicate transaction.");
          }
          if (classification.transactionType === "TRANSFER" && classification.needsReview) {
            reviewReasons.push("Transfer recipient ownership is uncertain.");
          } else if (classification.categorizedBy === "ai" && classification.needsReview) {
            reviewReasons.push("AI classification confidence is below threshold.");
          } else if (classification.needsReview) {
            reviewReasons.push("Merchant identified, but category is uncertain.");
          }

          const needsReview = reviewReasons.length > 0;

          const reviewStatus =
            dupCheck.duplicateStatus === "POSSIBLE_DUPLICATE"
              ? "POSSIBLE_DUPLICATE"
              : needsReview
              ? "NEEDS_REVIEW"
              : "AUTO_CLASSIFIED";

          if (reviewStatus === "NEEDS_REVIEW" || reviewStatus === "POSSIBLE_DUPLICATE") {
            needsReviewCount++;
          }

          const now = new Date().toISOString();
          const tx: Transaction = {
            id: crypto.randomUUID(),
            messageId,
            transactionReference: extracted.transactionReference,
            accountIdentifier: extracted.accountIdentifier,
            merchant: extracted.merchant,
            originalMerchant: extracted.originalMerchant,
            description: extracted.description,
            amount: extracted.amount,
            currency: extracted.currency,
            transactionDate: txDate,
            transactionType: classification.transactionType,
            primaryCategory: classification.primaryCategory,
            subcategory: classification.subcategory,
            confidence: classification.confidence,
            classificationConfidence: classification.confidence,
            merchantConfidence: extracted.merchantConfidence,
            reviewStatus,
            reviewReasons,
            reviewReason: reviewReasons[0],
            duplicateStatus: dupCheck.duplicateStatus,
            originalTransactionId,
            notes: "",
            lineItems: extracted.lineItems,
            source: "GMAIL",
            categorizedBy: classification.categorizedBy,
            emailSubject: subject,
            deletedAt: null,
            auditLog: [],
            createdAt: now,
            updatedAt: now,
          };

          newTransactions.push(tx);
          allKnown.push(tx);

          if (process.env.EXTRACTION_DIAGNOSTICS === "true") {
            console.info("[KYE:diag]", {
              messageId,
              bankName: extracted.bankName || "Unknown",
              amount: tx.amount,
              currency: tx.currency,
              merchant: tx.merchant,
              transactionType: tx.transactionType,
              primaryCategory: tx.primaryCategory,
              reviewStatus: tx.reviewStatus,
            });
          }
        }
      } finally {
        lock.release();
      }
    } finally {
      await client.logout();
    }

    return {
      newTransactions,
      scannedCount,
      extractedCount,
      failedExtractionCount,
      ignoredNonTransactionCount,
      skippedDuplicates,
      needsReviewCount,
    };
  } finally {
    isSyncRunning = false;
  }
}
