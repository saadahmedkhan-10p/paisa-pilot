import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import { classifyTransaction } from "./categorizer";
import { extractTransactionFromEmail } from "./extractor";
import { AuditEntry, CategoryRule, Transaction } from "./types";

export interface ReprocessPreviewItem {
  id: string;
  messageId: string;
  emailFound: boolean;
  skippedManual: boolean;
  changed: boolean;
  existing: {
    merchant: string;
    amount: number;
    currency: string;
    transactionType: Transaction["transactionType"];
    primaryCategory: Transaction["primaryCategory"];
    subcategory: string;
    reviewStatus: Transaction["reviewStatus"];
  };
  proposed: {
    merchant: string;
    originalMerchant: string;
    description: string;
    amount: number;
    currency: string;
    transactionReference?: string;
    transactionType: Transaction["transactionType"];
    primaryCategory: Transaction["primaryCategory"];
    subcategory: string;
    confidence: number;
    reviewStatus: Transaction["reviewStatus"];
    categorizedBy: Transaction["categorizedBy"];
  };
  reason: string;
}

export async function generateReprocessPreview(
  transactions: Transaction[],
  customRules: CategoryRule[],
  userAccounts: string[]
): Promise<ReprocessPreviewItem[]> {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;

  if (!user || !pass) {
    throw new Error("GMAIL_USER and GMAIL_APP_PASSWORD must be configured");
  }

  const client = new ImapFlow({
    host: "imap.gmail.com",
    port: 993,
    secure: true,
    auth: { user, pass },
    logger: false,
  });

  const previews: ReprocessPreviewItem[] = [];

  await client.connect();
  try {
    const lock = await client.getMailboxLock("INBOX");
    try {
      for (const tx of transactions) {
        if (tx.deletedAt) continue;

        const existingSnap = {
          merchant: tx.merchant,
          amount: tx.amount,
          currency: tx.currency,
          transactionType: tx.transactionType,
          primaryCategory: tx.primaryCategory,
          subcategory: tx.subcategory,
          reviewStatus: tx.reviewStatus,
        };

        // Preserve legitimate manual user corrections
        if (tx.categorizedBy === "manual" || tx.reviewStatus === "CONFIRMED") {
          previews.push({
            id: tx.id,
            messageId: tx.messageId,
            emailFound: false,
            skippedManual: true,
            changed: false,
            existing: existingSnap,
            proposed: {
              ...existingSnap,
              originalMerchant: tx.originalMerchant,
              description: tx.description,
              transactionReference: tx.transactionReference,
              confidence: tx.confidence,
              categorizedBy: tx.categorizedBy,
            },
            reason: "Preserved manual/confirmed transaction",
          });
          continue;
        }

        // Look up original email by Message-ID header
        const cleanMsgId = tx.messageId.replace(/^<|>$/g, "");
        const uids = await client.search({ header: { "message-id": cleanMsgId } });

        if (!uids || uids.length === 0) {
          previews.push({
            id: tx.id,
            messageId: tx.messageId,
            emailFound: false,
            skippedManual: false,
            changed: false,
            existing: existingSnap,
            proposed: {
              ...existingSnap,
              originalMerchant: tx.originalMerchant,
              description: tx.description,
              transactionReference: tx.transactionReference,
              confidence: tx.confidence,
              categorizedBy: tx.categorizedBy,
            },
            reason: "Original email not found in INBOX; retained existing values",
          });
          continue;
        }

        let extracted = null;
        for await (const msg of client.fetch([uids[0]], { source: true })) {
          if (!msg.source) continue;
          const parsed = await simpleParser(msg.source);
          extracted = extractTransactionFromEmail(
            parsed.subject || "",
            parsed.text || "",
            typeof parsed.html === "string" ? parsed.html : "",
            parsed.from?.text || ""
          );
        }

        if (!extracted) {
          previews.push({
            id: tx.id,
            messageId: tx.messageId,
            emailFound: true,
            skippedManual: false,
            changed: false,
            existing: existingSnap,
            proposed: {
              ...existingSnap,
              originalMerchant: tx.originalMerchant,
              description: tx.description,
              transactionReference: tx.transactionReference,
              confidence: tx.confidence,
              categorizedBy: tx.categorizedBy,
            },
            reason: "Could not re-extract from original email; retained existing values",
          });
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

        const needsReview =
          extracted.uncertainAmount ||
          extracted.uncertainMerchant ||
          classification.needsReview;

        const nextReviewStatus: Transaction["reviewStatus"] = needsReview
          ? "NEEDS_REVIEW"
          : "AUTO_CLASSIFIED";

        const proposed = {
          merchant: extracted.merchant,
          originalMerchant: extracted.originalMerchant,
          description: extracted.description,
          amount: extracted.amount,
          currency: extracted.currency,
          transactionReference: extracted.transactionReference,
          transactionType: classification.transactionType,
          primaryCategory: classification.primaryCategory,
          subcategory: classification.subcategory,
          confidence: classification.confidence,
          reviewStatus: nextReviewStatus,
          categorizedBy: classification.categorizedBy,
        };

        const changed =
          proposed.merchant !== existingSnap.merchant ||
          proposed.transactionType !== existingSnap.transactionType ||
          proposed.primaryCategory !== existingSnap.primaryCategory ||
          proposed.subcategory !== existingSnap.subcategory ||
          proposed.reviewStatus !== existingSnap.reviewStatus ||
          proposed.amount !== existingSnap.amount;

        previews.push({
          id: tx.id,
          messageId: tx.messageId,
          emailFound: true,
          skippedManual: false,
          changed,
          existing: existingSnap,
          proposed,
          reason: changed
            ? "Re-extracted and reclassified from original Gmail message"
            : "No changes needed",
        });
      }
    } finally {
      lock.release();
    }
  } finally {
    await client.logout();
  }

  return previews;
}

export function applyReprocessChanges(
  transactions: Transaction[],
  previews: ReprocessPreviewItem[]
): { updated: Transaction[]; correctedCount: number } {
  const previewMap = new Map(previews.map((p) => [p.id, p]));
  const now = new Date().toISOString();
  let correctedCount = 0;

  const updated = transactions.map((tx) => {
    const p = previewMap.get(tx.id);
    if (!p || !p.changed || p.skippedManual) return tx;

    correctedCount++;
    const audit: AuditEntry[] = tx.auditLog ? [...tx.auditLog] : [];
    const addAudit = (field: string, oldVal: unknown, newVal: unknown) => {
      if (oldVal !== newVal) {
        audit.push({
          timestamp: now,
          field,
          oldValue: String(oldVal ?? ""),
          newValue: String(newVal ?? ""),
          reason: "Historical reprocessing",
        });
      }
    };

    addAudit("merchant", tx.merchant, p.proposed.merchant);
    addAudit("amount", tx.amount, p.proposed.amount);
    addAudit("transactionType", tx.transactionType, p.proposed.transactionType);
    addAudit("primaryCategory", tx.primaryCategory, p.proposed.primaryCategory);
    addAudit("subcategory", tx.subcategory, p.proposed.subcategory);
    addAudit("reviewStatus", tx.reviewStatus, p.proposed.reviewStatus);

    return {
      ...tx,
      merchant: p.proposed.merchant,
      originalMerchant: p.proposed.originalMerchant,
      description: p.proposed.description,
      amount: p.proposed.amount,
      currency: p.proposed.currency,
      transactionReference: p.proposed.transactionReference || tx.transactionReference,
      transactionType: p.proposed.transactionType,
      primaryCategory: p.proposed.primaryCategory,
      subcategory: p.proposed.subcategory,
      confidence: p.proposed.confidence,
      reviewStatus: p.proposed.reviewStatus,
      categorizedBy: p.proposed.categorizedBy,
      auditLog: audit,
      updatedAt: now,
    };
  });

  return { updated, correctedCount };
}
