import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { readStore, writeStore } from "@/lib/storage";
import { BudgetConfig } from "@/lib/types";

export async function GET(req: NextRequest) {
  const authErr = requireAuth(req);
  if (authErr) return authErr;
  const store = await readStore();
  return NextResponse.json({ budgets: store.budgets || [] });
}

export async function POST(req: NextRequest) {
  const authErr = requireAuth(req);
  if (authErr) return authErr;

  const body = await req.json().catch(() => ({}));
  const { scope, target, limit, currency, alertThresholdPct } = body as {
    scope?: "overall" | "category" | "subcategory";
    target?: string;
    limit?: number;
    currency?: string;
    alertThresholdPct?: number;
  };

  if (!scope || !target?.trim() || typeof limit !== "number" || isNaN(limit) || limit <= 0) {
    return NextResponse.json(
      { error: "Valid scope, target, and positive limit are required" },
      { status: 400 }
    );
  }

  const store = await readStore();
  if (!store.budgets) store.budgets = [];

  const cur = (currency || "PKR").trim().toUpperCase();
  const normalizedTarget = target.trim();

  const existing = store.budgets.find(
    (b) =>
      b.scope === scope &&
      b.target.toLowerCase() === normalizedTarget.toLowerCase() &&
      b.currency.toUpperCase() === cur
  );
  if (existing) {
    return NextResponse.json(
      { error: `A ${scope} budget for ${normalizedTarget} (${cur}) already exists.` },
      { status: 409 }
    );
  }

  const now = new Date().toISOString();
  const budget: BudgetConfig = {
    id: crypto.randomUUID(),
    scope,
    target: normalizedTarget,
    limit,
    currency: cur,
    alertThresholdPct:
      typeof alertThresholdPct === "number" && alertThresholdPct > 0 && alertThresholdPct <= 100
        ? alertThresholdPct
        : 80,
    createdAt: now,
    updatedAt: now,
  };

  store.budgets.push(budget);
  await writeStore(store);

  return NextResponse.json({ budget }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const authErr = requireAuth(req);
  if (authErr) return authErr;

  const body = await req.json().catch(() => ({}));
  const { id, scope, target, limit, alertThresholdPct } = body as {
    id?: string;
    scope?: "overall" | "category" | "subcategory";
    target?: string;
    limit?: number;
    alertThresholdPct?: number;
  };

  if (!id) {
    return NextResponse.json({ error: "Budget id is required" }, { status: 400 });
  }

  const store = await readStore();
  if (!store.budgets) store.budgets = [];
  const idx = store.budgets.findIndex((b) => b.id === id);
  if (idx === -1) {
    return NextResponse.json({ error: "Budget not found" }, { status: 404 });
  }

  if (scope) store.budgets[idx].scope = scope;
  if (typeof target === "string" && target.trim()) {
    store.budgets[idx].target = target.trim();
  }
  if (typeof limit === "number" && !isNaN(limit) && limit > 0) {
    store.budgets[idx].limit = limit;
  }
  if (typeof alertThresholdPct === "number" && alertThresholdPct > 0 && alertThresholdPct <= 100) {
    store.budgets[idx].alertThresholdPct = alertThresholdPct;
  }
  store.budgets[idx].updatedAt = new Date().toISOString();

  await writeStore(store);
  return NextResponse.json({ budget: store.budgets[idx] });
}

export async function DELETE(req: NextRequest) {
  const authErr = requireAuth(req);
  if (authErr) return authErr;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Budget id is required" }, { status: 400 });
  }

  const store = await readStore();
  const before = (store.budgets || []).length;
  store.budgets = (store.budgets || []).filter((b) => b.id !== id);
  if (store.budgets.length === before) {
    return NextResponse.json({ error: "Budget not found" }, { status: 404 });
  }

  await writeStore(store);
  return NextResponse.json({ ok: true });
}
