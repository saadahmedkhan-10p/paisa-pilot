import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { computeUpcomingAndForecast, detectRecurringPatterns } from "@/lib/recurring";
import { readStore, writeStore } from "@/lib/storage";
import {
  BucketCategory,
  RecurrenceFrequency,
  RecurringCommitment,
  RecurringCommitmentStatus,
} from "@/lib/types";

const VALID_FREQUENCIES: RecurrenceFrequency[] = [
  "weekly",
  "biweekly",
  "monthly",
  "quarterly",
  "yearly",
];

export async function GET(req: NextRequest) {
  const authErr = requireAuth(req);
  if (authErr) return authErr;

  const store = await readStore();
  const commitments = store.recurringCommitments || [];
  const dismissedKeys = store.dismissedRecurringKeys || [];
  const suggestions = detectRecurringPatterns(store.transactions, commitments, dismissedKeys);
  const { upcoming, forecasts } = computeUpcomingAndForecast(commitments, store.transactions);

  return NextResponse.json({
    commitments,
    suggestions,
    upcoming,
    forecasts,
  });
}

export async function POST(req: NextRequest) {
  const authErr = requireAuth(req);
  if (authErr) return authErr;

  const body = await req.json().catch(() => ({}));

  // Dismiss a suggestion
  if (body?.action === "dismiss" && typeof body?.key === "string") {
    const store = await readStore();
    if (!store.dismissedRecurringKeys) store.dismissedRecurringKeys = [];
    if (!store.dismissedRecurringKeys.includes(body.key)) {
      store.dismissedRecurringKeys.push(body.key);
      await writeStore(store);
    }
    return NextResponse.json({ ok: true });
  }

  const {
    name,
    merchant,
    amount,
    isVariableAmount,
    currency,
    transactionType,
    primaryCategory,
    subcategory,
    frequency,
    nextDueDate,
    source,
    confidence,
    evidence,
    notes,
  } = body as Partial<RecurringCommitment>;

  if (
    !name?.trim() ||
    !merchant?.trim() ||
    typeof amount !== "number" ||
    isNaN(amount) ||
    amount <= 0 ||
    !frequency ||
    !VALID_FREQUENCIES.includes(frequency) ||
    !nextDueDate ||
    isNaN(Date.parse(nextDueDate))
  ) {
    return NextResponse.json(
      { error: "Valid name, merchant, positive amount, frequency, and nextDueDate are required" },
      { status: 400 }
    );
  }

  const txType = transactionType === "INCOME" ? "INCOME" : "EXPENSE";
  const now = new Date().toISOString();
  const commitment: RecurringCommitment = {
    id: crypto.randomUUID(),
    name: name.trim(),
    merchant: merchant.trim(),
    amount,
    isVariableAmount: Boolean(isVariableAmount),
    currency: (currency || "PKR").trim().toUpperCase(),
    transactionType: txType,
    primaryCategory: (primaryCategory || "Needs") as BucketCategory,
    subcategory: subcategory?.trim() || "General",
    frequency,
    nextDueDate: new Date(nextDueDate).toISOString(),
    status: "confirmed",
    source: source === "detected" ? "detected" : "manual",
    confidence,
    evidence,
    notes: notes?.trim() || "",
    createdAt: now,
    updatedAt: now,
  };

  const store = await readStore();
  if (!store.recurringCommitments) store.recurringCommitments = [];
  store.recurringCommitments.push(commitment);
  await writeStore(store);

  return NextResponse.json({ commitment }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const authErr = requireAuth(req);
  if (authErr) return authErr;

  const body = await req.json().catch(() => ({}));
  const {
    id,
    name,
    amount,
    isVariableAmount,
    frequency,
    nextDueDate,
    primaryCategory,
    subcategory,
    status,
    notes,
  } = body as Partial<RecurringCommitment> & { id?: string };

  if (!id) {
    return NextResponse.json({ error: "Commitment id is required" }, { status: 400 });
  }

  const store = await readStore();
  if (!store.recurringCommitments) store.recurringCommitments = [];
  const idx = store.recurringCommitments.findIndex((c) => c.id === id);
  if (idx === -1) {
    return NextResponse.json({ error: "Commitment not found" }, { status: 404 });
  }

  const c = store.recurringCommitments[idx];
  if (typeof name === "string" && name.trim()) c.name = name.trim();
  if (typeof amount === "number" && !isNaN(amount) && amount > 0) c.amount = amount;
  if (typeof isVariableAmount === "boolean") c.isVariableAmount = isVariableAmount;
  if (frequency && VALID_FREQUENCIES.includes(frequency)) c.frequency = frequency;
  if (typeof nextDueDate === "string" && !isNaN(Date.parse(nextDueDate))) {
    c.nextDueDate = new Date(nextDueDate).toISOString();
  }
  if (primaryCategory) c.primaryCategory = primaryCategory;
  if (typeof subcategory === "string" && subcategory.trim()) c.subcategory = subcategory.trim();
  if (status && (["confirmed", "paused", "dismissed"] as RecurringCommitmentStatus[]).includes(status)) {
    c.status = status;
  }
  if (typeof notes === "string") c.notes = notes.trim();
  c.updatedAt = new Date().toISOString();

  await writeStore(store);
  return NextResponse.json({ commitment: c });
}

export async function DELETE(req: NextRequest) {
  const authErr = requireAuth(req);
  if (authErr) return authErr;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Commitment id is required" }, { status: 400 });
  }

  const store = await readStore();
  const before = (store.recurringCommitments || []).length;
  store.recurringCommitments = (store.recurringCommitments || []).filter((c) => c.id !== id);
  if (store.recurringCommitments.length === before) {
    return NextResponse.json({ error: "Commitment not found" }, { status: 404 });
  }

  await writeStore(store);
  return NextResponse.json({ ok: true });
}
