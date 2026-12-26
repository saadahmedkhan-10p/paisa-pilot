import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { isGmailSyncInProgress, syncGmailExpenses } from "@/lib/gmail-sync";
import { readStore, writeStore } from "@/lib/storage";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const authErr = requireAuth(req);
  if (authErr) return authErr;
  if (isGmailSyncInProgress()) {
    return NextResponse.json(
      { error: "A Gmail sync is already in progress. Please wait." },
      { status: 409 }
    );
  }

  let fullResync = false;
  try {
    const body = await req.json();
    fullResync = Boolean(body?.fullResync);
  } catch {
    // Empty body is fine
  }

  const store = await readStore();

  try {
    const result = await syncGmailExpenses(
      store.transactions,
      store.customRules,
      store.userAccounts,
      {
        lastSyncedAt: store.syncStatus.lastSyncedAt,
        fullResync,
      }
    );

    store.transactions.push(...result.newTransactions);
    store.syncStatus = {
      lastSyncedAt: new Date().toISOString(),
      lastScannedCount: result.scannedCount,
      lastExtractedCount: result.extractedCount,
      lastFailedExtractionCount: result.failedExtractionCount,
      lastIgnoredNonTransactionCount: result.ignoredNonTransactionCount,
      lastNewCount: result.newTransactions.length,
      lastSkippedDuplicates: result.skippedDuplicates,
      lastNeedsReviewCount: result.needsReviewCount,
      totalSynced: store.transactions.filter((t) => !t.deletedAt).length,
      lastError: null,
    };

    await writeStore(store);

    return NextResponse.json({
      added: result.newTransactions.length,
      scanned: result.scannedCount,
      extracted: result.extractedCount,
      failedExtraction: result.failedExtractionCount,
      ignoredNonTransaction: result.ignoredNonTransactionCount,
      skippedDuplicates: result.skippedDuplicates,
      needsReview: result.needsReviewCount,
      syncStatus: store.syncStatus,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to sync Gmail";
    store.syncStatus.lastError = message;
    try {
      await writeStore(store);
    } catch {
      // Do not mask the primary sync error if storage itself is unavailable
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
