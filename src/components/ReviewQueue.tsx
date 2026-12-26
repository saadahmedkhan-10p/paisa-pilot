"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, CopyX, Keyboard, Sparkles, Trash2 } from "lucide-react";
import type { BucketCategory, Transaction } from "@/lib/types";
import { BUCKET_COLORS } from "./constants";

interface ReviewQueueProps {
  items: Transaction[];
  onUpdate: (
    tx: Transaction,
    updates: Partial<Pick<Transaction, "primaryCategory" | "reviewStatus" | "duplicateStatus">>
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onSaveRuleForTx: (tx: Transaction, bucket: BucketCategory) => Promise<void>;
  onInspect: (tx: Transaction) => void;
}

export function ReviewQueue({
  items,
  onUpdate,
  onDelete,
  onSaveRuleForTx,
  onInspect,
}: ReviewQueueProps) {
  const [focusedIdx, setFocusedIdx] = useState(0);
  const [keyboardEnabled, setKeyboardEnabled] = useState(false);

  useEffect(() => {
    if (focusedIdx >= items.length) {
      setFocusedIdx(Math.max(0, items.length - 1));
    }
  }, [items.length, focusedIdx]);

  useEffect(() => {
    if (!keyboardEnabled || items.length === 0) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;

      const current = items[focusedIdx];
      if (!current) return;

      if (e.key === "j" || e.key === "ArrowDown") {
        e.preventDefault();
        setFocusedIdx((i) => Math.min(items.length - 1, i + 1));
      } else if (e.key === "k" || e.key === "ArrowUp") {
        e.preventDefault();
        setFocusedIdx((i) => Math.max(0, i - 1));
      } else if (e.key === "c") {
        e.preventDefault();
        onUpdate(current, { reviewStatus: "CONFIRMED" });
      } else if (e.key === "d") {
        e.preventDefault();
        onUpdate(current, {
          reviewStatus: "CONFIRMED_DUPLICATE",
          duplicateStatus: "CONFIRMED_DUPLICATE",
        });
      } else if (e.key === "1") {
        e.preventDefault();
        onUpdate(current, { primaryCategory: "Needs", reviewStatus: "CONFIRMED" });
      } else if (e.key === "2") {
        e.preventDefault();
        onUpdate(current, { primaryCategory: "Wants", reviewStatus: "CONFIRMED" });
      } else if (e.key === "3") {
        e.preventDefault();
        onUpdate(current, { primaryCategory: "Savings", reviewStatus: "CONFIRMED" });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [keyboardEnabled, items, focusedIdx, onUpdate]);

  if (items.length === 0) {
    return (
      <section className="rounded-2xl border border-[#e5e8e3] bg-white p-8 text-center space-y-2 shadow-sm">
        <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
        <h3 className="text-sm font-semibold text-[#111814]">All caught up!</h3>
        <p className="text-xs text-zinc-500">
          No uncertain extractions, uncategorized items, or possible duplicates remain.
        </p>
      </section>
    );
  }

  return (
    <section
      id="review-queue"
      className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-3 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-amber-900 font-semibold text-sm">
          <AlertTriangle className="w-4 h-4 text-amber-600" />
          Review Queue ({items.length} items need attention)
        </div>
        <button
          type="button"
          onClick={() => setKeyboardEnabled((v) => !v)}
          className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg border transition ${
            keyboardEnabled
              ? "bg-[#12372A] text-white border-[#12372A]"
              : "bg-white text-zinc-700 border-amber-200 hover:border-amber-300"
          }`}
        >
          <Keyboard className="w-3.5 h-3.5" />
          {keyboardEnabled ? "Keyboard Triage Active" : "Enable Keyboard Triage"}
        </button>
      </div>

      {keyboardEnabled && (
        <div className="flex flex-wrap gap-2 text-[11px] text-amber-900 bg-white/80 border border-amber-200 rounded-lg px-3 py-2">
          <span>
            <kbd className="px-1.5 py-0.5 bg-zinc-100 rounded border">J</kbd>/
            <kbd className="px-1.5 py-0.5 bg-zinc-100 rounded border">K</kbd> Navigate
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 bg-zinc-100 rounded border">C</kbd> Confirm
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 bg-zinc-100 rounded border">D</kbd> Mark Duplicate
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 bg-zinc-100 rounded border">1</kbd> Needs ·{" "}
            <kbd className="px-1.5 py-0.5 bg-zinc-100 rounded border">2</kbd> Wants ·{" "}
            <kbd className="px-1.5 py-0.5 bg-zinc-100 rounded border">3</kbd> Savings
          </span>
        </div>
      )}

      <div className="space-y-2">
        {items.map((tx, idx) => {
          const isFocused = keyboardEnabled && idx === focusedIdx;
          return (
            <div
              key={tx.id}
              onClick={() => setFocusedIdx(idx)}
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border px-3.5 py-3 rounded-xl text-xs transition ${
                isFocused
                  ? "border-[#12372A] ring-2 ring-[#12372A]/20"
                  : "border-[#e5e8e3] hover:border-zinc-300"
              }`}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onInspect(tx)}
                    className="font-semibold text-[#111814] hover:text-emerald-800 hover:underline text-left"
                  >
                    {tx.merchant}
                  </button>
                  <span className="font-mono font-semibold text-[#111814]">
                    {tx.currency} {tx.amount.toFixed(2)}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full border text-[10px] font-medium ${BUCKET_COLORS[tx.primaryCategory]}`}
                  >
                    {tx.primaryCategory} → {tx.subcategory}
                  </span>
                </div>
                <div className="text-[11px] text-amber-800">
                  {(tx.reviewReasons && tx.reviewReasons.length > 0
                    ? tx.reviewReasons.join(" ")
                    : tx.reviewReason) || tx.reviewStatus}
                  {typeof tx.merchantConfidence === "number" &&
                    ` · Merchant conf: ${Math.round(tx.merchantConfidence * 100)}%`}
                  {` · Category conf: ${Math.round(
                    (tx.classificationConfidence ?? tx.confidence) * 100
                  )}%`}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {(["Needs", "Wants", "Savings"] as BucketCategory[]).map((bucket) => (
                  <button
                    key={bucket}
                    type="button"
                    onClick={() =>
                      onUpdate(tx, { primaryCategory: bucket, reviewStatus: "CONFIRMED" })
                    }
                    className="px-2 py-1 rounded-md border border-[#e5e8e3] bg-[#f6f7f4] hover:bg-zinc-200/70 text-[#111814] font-medium"
                    title={`Set ${bucket} & Confirm`}
                  >
                    {bucket}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => onUpdate(tx, { reviewStatus: "CONFIRMED" })}
                  className="inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-1 rounded-md font-medium"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Confirm
                </button>
                {tx.primaryCategory !== "Uncategorized" && (
                  <button
                    type="button"
                    onClick={() => onSaveRuleForTx(tx, tx.primaryCategory)}
                    className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 px-2 py-1 rounded-md font-medium"
                    title="Confirm and always apply this category for this merchant"
                  >
                    <Sparkles className="w-3 h-3" />+ Rule
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    onUpdate(tx, {
                      reviewStatus: "CONFIRMED_DUPLICATE",
                      duplicateStatus: "CONFIRMED_DUPLICATE",
                    })
                  }
                  className="inline-flex items-center gap-1 text-zinc-600 hover:text-amber-800 px-2 py-1 rounded-md hover:bg-amber-50"
                  title="Mark as Duplicate"
                >
                  <CopyX className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(tx.id)}
                  className="text-zinc-500 hover:text-red-600 p-1 rounded-md hover:bg-red-50"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
