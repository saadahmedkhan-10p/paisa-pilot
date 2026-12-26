import fs from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { applyReprocessChanges, generateReprocessPreview } from "@/lib/reprocess";
import { readStore, writeStore } from "@/lib/storage";

export async function POST(req: NextRequest) {
  const authErr = requireAuth(req);
  if (authErr) return authErr;

  const body = await req.json().catch(() => ({}));
  const apply = Boolean(body?.apply);

  const store = await readStore();
  const previews = await generateReprocessPreview(
    store.transactions,
    store.customRules,
    store.userAccounts
  );

  if (!apply) {
    return NextResponse.json({
      mode: "preview",
      total: previews.length,
      wouldChange: previews.filter((p) => p.changed).length,
      previews,
    });
  }

  // Create timestamped backup before applying changes
  const dataDir = path.join(process.cwd(), "data");
  const backupPath = path.join(dataDir, `expenses.reprocess.backup.${Date.now()}.json`);
  await fs.writeFile(backupPath, JSON.stringify(store, null, 2), "utf-8");

  const { updated, correctedCount } = applyReprocessChanges(store.transactions, previews);
  store.transactions = updated;
  await writeStore(store);

  return NextResponse.json({
    mode: "applied",
    correctedCount,
    backupPath,
    previews,
  });
}
