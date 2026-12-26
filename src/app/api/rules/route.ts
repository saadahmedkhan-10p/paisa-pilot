import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { readStore, writeStore } from "@/lib/storage";
import { BucketCategory, CategoryRule, TransactionType } from "@/lib/types";

export async function GET(req: NextRequest) {
  const authErr = requireAuth(req);
  if (authErr) return authErr;
  const store = await readStore();
  return NextResponse.json({ rules: store.customRules });
}

export async function POST(req: NextRequest) {
  const authErr = requireAuth(req);
  if (authErr) return authErr;

  const body = await req.json().catch(() => ({}));
  const { type, pattern, bucket, subCategory, transactionType } = body as {
    type?: "merchant" | "keyword";
    pattern?: string;
    bucket?: BucketCategory;
    subCategory?: string;
    transactionType?: TransactionType;
  };

  if (!pattern?.trim() || !bucket || !subCategory?.trim()) {
    return NextResponse.json(
      { error: "pattern, bucket, and subCategory are required" },
      { status: 400 }
    );
  }

  const ruleType = type || "merchant";
  const normalizedPattern = pattern.trim().toLowerCase();
  const store = await readStore();

  const duplicate = store.customRules.find(
    (r) => r.type === ruleType && r.pattern.trim().toLowerCase() === normalizedPattern
  );
  if (duplicate) {
    return NextResponse.json(
      { error: `A ${ruleType} rule for "${pattern.trim()}" already exists.` },
      { status: 409 }
    );
  }

  const now = new Date().toISOString();
  const rule: CategoryRule = {
    id: crypto.randomUUID(),
    type: ruleType,
    pattern: pattern.trim(),
    transactionType: transactionType || "EXPENSE",
    bucket,
    subCategory: subCategory.trim(),
    enabled: true,
    createdAt: now,
    updatedAt: now,
  };

  store.customRules.push(rule);
  await writeStore(store);

  return NextResponse.json({ rule });
}

export async function PATCH(req: NextRequest) {
  const authErr = requireAuth(req);
  if (authErr) return authErr;

  const body = await req.json().catch(() => ({}));
  const { id, enabled, bucket, subCategory, pattern, transactionType } = body as {
    id?: string;
    enabled?: boolean;
    bucket?: BucketCategory;
    subCategory?: string;
    pattern?: string;
    transactionType?: TransactionType;
  };

  if (!id) {
    return NextResponse.json({ error: "Rule id is required" }, { status: 400 });
  }

  const store = await readStore();
  const idx = store.customRules.findIndex((r) => r.id === id);
  if (idx === -1) {
    return NextResponse.json({ error: "Rule not found" }, { status: 404 });
  }

  const rule = store.customRules[idx];
  if (typeof enabled === "boolean") rule.enabled = enabled;
  if (bucket) rule.bucket = bucket;
  if (typeof subCategory === "string" && subCategory.trim()) rule.subCategory = subCategory.trim();
  if (typeof pattern === "string" && pattern.trim()) rule.pattern = pattern.trim();
  if (transactionType) rule.transactionType = transactionType;
  rule.updatedAt = new Date().toISOString();

  await writeStore(store);
  return NextResponse.json({ rule });
}

export async function DELETE(req: NextRequest) {
  const authErr = requireAuth(req);
  if (authErr) return authErr;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Rule id is required" }, { status: 400 });
  }

  const store = await readStore();
  const before = store.customRules.length;
  store.customRules = store.customRules.filter((r) => r.id !== id);
  if (store.customRules.length === before) {
    return NextResponse.json({ error: "Rule not found" }, { status: 404 });
  }

  await writeStore(store);
  return NextResponse.json({ ok: true });
}
