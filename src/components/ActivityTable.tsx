"use client";

import React from "react";
import { Download, Trash2, X } from "lucide-react";
import type { BucketCategory, ReviewStatus, Transaction, TransactionType } from "@/lib/types";
import { BUCKET_COLORS } from "./constants";

interface ActivityTableProps {
  transactions: Transaction[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  filterBucket: BucketCategory | "All";
  onFilterBucketChange: (b: BucketCategory | "All") => void;
  filterType: TransactionType | "All";
  onFilterTypeChange: (t: TransactionType | "All") => void;
  filterReview: ReviewStatus | "All";
  onFilterReviewChange: (r: ReviewStatus | "All") => void;
  selectedIds: Set<string>;
  onSelectedIdsChange: (next: Set<string>) => void;
  onBulkAction: (action: "confirm" | "mark_duplicate") => Promise<void>;
  onInspect: (tx: Transaction) => void;
  onDelete: (id: string) => Promise<void>;
  onExportCsv: () => void;
  onClearFilters: () => void;
}

export function ActivityTable({
  transactions,
  searchQuery,
  onSearchChange,
  filterBucket,
  onFilterBucketChange,
  filterType,
  onFilterTypeChange,
  filterReview,
  onFilterReviewChange,
  selectedIds,
  onSelectedIdsChange,
  onBulkAction,
  onInspect,
  onDelete,
  onExportCsv,
  onClearFilters,
}: ActivityTableProps) {
  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    filterBucket !== "All" ||
    filterType !== "All" ||
    filterReview !== "All";

  const allSelected =
    transactions.length > 0 && transactions.every((tx) => selectedIds.has(tx.id));

  return (
    <section
      id="activity-section"
      className="rounded-2xl border border-[#e5e8e3] bg-white shadow-sm overflow-hidden"
    >
      {/* Filters & Actions Bar */}
      <div className="flex flex-col gap-2.5 px-4 py-3.5 border-b border-[#e5e8e3]">
        <div className="flex flex-wrap items-center gap-2 w-full">
          <input
            type="text"
            placeholder="Search merchant, description, or subcategory..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] placeholder:text-zinc-500 rounded-xl px-3 py-1.5 text-xs flex-1 min-w-[180px]"
          />
          <select
            value={filterBucket}
            onChange={(e) => onFilterBucketChange(e.target.value as BucketCategory | "All")}
            className="bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-xl px-2.5 py-1.5 text-xs"
          >
            <option value="All">All Buckets</option>
            <option value="Needs">Needs</option>
            <option value="Wants">Wants</option>
            <option value="Savings">Savings</option>
            <option value="Uncategorized">Uncategorized</option>
          </select>
          <select
            value={filterType}
            onChange={(e) => onFilterTypeChange(e.target.value as TransactionType | "All")}
            className="bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-xl px-2.5 py-1.5 text-xs"
          >
            <option value="All">All Types</option>
            <option value="EXPENSE">EXPENSE</option>
            <option value="INCOME">INCOME</option>
            <option value="TRANSFER">TRANSFER</option>
            <option value="INVESTMENT">INVESTMENT</option>
            <option value="REFUND">REFUND</option>
            <option value="REVERSAL">REVERSAL</option>
          </select>
          <select
            value={filterReview}
            onChange={(e) => onFilterReviewChange(e.target.value as ReviewStatus | "All")}
            className="bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-xl px-2.5 py-1.5 text-xs"
          >
            <option value="All">All Statuses</option>
            <option value="AUTO_CLASSIFIED">AUTO_CLASSIFIED</option>
            <option value="NEEDS_REVIEW">NEEDS_REVIEW</option>
            <option value="CONFIRMED">CONFIRMED</option>
            <option value="POSSIBLE_DUPLICATE">POSSIBLE_DUPLICATE</option>
          </select>
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 bg-[#f6f7f4] hover:bg-zinc-200/60 border border-[#e5e8e3] text-[#111814] rounded-xl px-2.5 py-1.5 text-xs font-medium transition"
            title="Export filtered transactions to CSV"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
        </div>

        {/* Active Filter Summary & Bulk Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            {transactions.length > 0 && (
              <label className="inline-flex items-center gap-1.5 text-zinc-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={(e) => {
                    if (e.target.checked) {
                      onSelectedIdsChange(new Set(transactions.map((t) => t.id)));
                    } else {
                      onSelectedIdsChange(new Set());
                    }
                  }}
                  className="accent-[#12372A]"
                />
                <span>Select all ({transactions.length})</span>
              </label>
            )}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onClearFilters}
                className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-medium"
              >
                <X className="w-3 h-3" /> Clear filters
              </button>
            )}
          </div>

          {selectedIds.size > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-zinc-600 font-medium">{selectedIds.size} selected</span>
              <button
                type="button"
                onClick={() => onBulkAction("confirm")}
                className="bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-1 rounded-lg font-medium"
              >
                Mark Confirmed
              </button>
              <button
                type="button"
                onClick={() => onBulkAction("mark_duplicate")}
                className="bg-zinc-200 hover:bg-zinc-300 text-[#111814] px-2.5 py-1 rounded-lg font-medium"
              >
                Mark Duplicate
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Transaction Rows */}
      {transactions.length === 0 ? (
        <div className="p-10 text-center text-sm text-zinc-500">
          No transactions match the current filters.
        </div>
      ) : (
        <div className="divide-y divide-[#e5e8e3]">
          {transactions.map((tx) => (
            <div
              key={tx.id}
              className="px-4 py-3 hover:bg-[#f6f7f4]/80 transition flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <input
                  type="checkbox"
                  checked={selectedIds.has(tx.id)}
                  onChange={(e) => {
                    const next = new Set(selectedIds);
                    if (e.target.checked) next.add(tx.id);
                    else next.delete(tx.id);
                    onSelectedIdsChange(next);
                  }}
                  className="accent-[#12372A] shrink-0"
                />
                <button
                  type="button"
                  onClick={() => onInspect(tx)}
                  className="text-left min-w-0 flex-1 group"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-sm text-[#111814] group-hover:text-emerald-800 truncate">
                      {tx.merchant}
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${BUCKET_COLORS[tx.primaryCategory]}`}
                    >
                      {tx.primaryCategory}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-500 truncate mt-0.5">
                    {new Date(tx.transactionDate).toLocaleDateString()} · {tx.subcategory}
                    {tx.notes ? ` · ${tx.notes}` : ""}
                  </div>
                </button>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <div className="text-right">
                  <div
                    className={`font-mono text-sm font-semibold ${
                      tx.transactionType === "INCOME"
                        ? "text-emerald-700"
                        : tx.transactionType === "TRANSFER"
                        ? "text-zinc-500"
                        : "text-[#111814]"
                    }`}
                  >
                    {tx.transactionType === "INCOME" ? "+" : ""}
                    {tx.currency} {tx.amount.toFixed(2)}
                  </div>
                  <div className="text-[10px] text-zinc-500">{tx.transactionType}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onDelete(tx.id)}
                  className="text-zinc-400 hover:text-red-600 transition p-1 rounded-md hover:bg-red-50"
                  title="Delete transaction"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
