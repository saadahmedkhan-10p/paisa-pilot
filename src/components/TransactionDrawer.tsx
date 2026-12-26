"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, History, Mail, Sparkles, Trash2, X } from "lucide-react";
import type { BucketCategory, Transaction, TransactionType } from "@/lib/types";
import { BUCKET_COLORS } from "./constants";

interface TransactionDrawerProps {
  transaction: Transaction | null;
  onClose: () => void;
  onSave: (
    tx: Transaction,
    updates: Partial<
      Pick<
        Transaction,
        | "merchant"
        | "amount"
        | "currency"
        | "transactionDate"
        | "transactionType"
        | "primaryCategory"
        | "subcategory"
        | "notes"
        | "reviewStatus"
      >
    >
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onCreateRule: (tx: Transaction) => Promise<void>;
}

export function TransactionDrawer({
  transaction,
  onClose,
  onSave,
  onDelete,
  onCreateRule,
}: TransactionDrawerProps) {
  const [merchant, setMerchant] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("PKR");
  const [transactionDate, setTransactionDate] = useState("");
  const [transactionType, setTransactionType] = useState<TransactionType>("EXPENSE");
  const [primaryCategory, setPrimaryCategory] = useState<BucketCategory>("Needs");
  const [subcategory, setSubcategory] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!transaction) return;
    setMerchant(transaction.merchant);
    setAmount(String(transaction.amount));
    setCurrency(transaction.currency);
    setTransactionDate(transaction.transactionDate.slice(0, 10));
    setTransactionType(transaction.transactionType);
    setPrimaryCategory(transaction.primaryCategory);
    setSubcategory(transaction.subcategory || "");
    setNotes(transaction.notes || "");
  }, [transaction]);

  useEffect(() => {
    if (!transaction) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [transaction, onClose]);

  if (!transaction) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(amount);
    if (!merchant.trim() || isNaN(parsed) || parsed < 0) return;
    setSaving(true);
    try {
      await onSave(transaction, {
        merchant: merchant.trim(),
        amount: parsed,
        currency: currency.trim().toUpperCase() || transaction.currency,
        transactionDate: transactionDate
          ? new Date(transactionDate).toISOString()
          : transaction.transactionDate,
        transactionType,
        primaryCategory,
        subcategory: subcategory.trim() || "General",
        notes,
        reviewStatus: "CONFIRMED",
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const confPct = Math.round(
    (transaction.classificationConfidence ?? transaction.confidence ?? 0) * 100
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30 backdrop-blur-[1px]">
      <div className="w-full max-w-md bg-white h-full shadow-2xl border-l border-[#e5e8e3] flex flex-col overflow-hidden">
        {/* Drawer Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#e5e8e3] bg-[#f6f7f4]">
          <div>
            <h2 className="text-sm font-bold text-[#111814]">Transaction Details</h2>
            <p className="text-[11px] text-zinc-500">
              {transaction.source} · Categorized by {transaction.categorizedBy} ({confPct}% conf)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-[#111814] hover:bg-zinc-200/60 transition"
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`px-2 py-0.5 rounded-full border font-medium ${BUCKET_COLORS[primaryCategory]}`}
            >
              {primaryCategory}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700 border border-zinc-200">
              {transaction.reviewStatus}
            </span>
            {transaction.duplicateStatus !== "UNIQUE" && (
              <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                {transaction.duplicateStatus}
              </span>
            )}
          </div>

          <div className="space-y-1">
            <label className="block font-medium text-zinc-600">Merchant</label>
            <input
              type="text"
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              className="w-full bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-3 py-2 text-xs"
              required
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2 space-y-1">
              <label className="block font-medium text-zinc-600">Amount</label>
              <input
                type="number"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-3 py-2 text-xs font-mono"
                required
              />
            </div>
            <div className="space-y-1">
              <label className="block font-medium text-zinc-600">Currency</label>
              <input
                type="text"
                value={currency}
                onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                className="w-full bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-3 py-2 text-xs font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="block font-medium text-zinc-600">Date</label>
              <input
                type="date"
                value={transactionDate}
                onChange={(e) => setTransactionDate(e.target.value)}
                className="w-full bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-3 py-2 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="block font-medium text-zinc-600">Type</label>
              <select
                value={transactionType}
                onChange={(e) => setTransactionType(e.target.value as TransactionType)}
                className="w-full bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-2.5 py-2 text-xs"
              >
                <option value="EXPENSE">EXPENSE</option>
                <option value="INCOME">INCOME</option>
                <option value="TRANSFER">TRANSFER</option>
                <option value="INVESTMENT">INVESTMENT</option>
                <option value="REFUND">REFUND</option>
                <option value="REVERSAL">REVERSAL</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="block font-medium text-zinc-600">Bucket Category</label>
              <select
                value={primaryCategory}
                onChange={(e) => setPrimaryCategory(e.target.value as BucketCategory)}
                className="w-full bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-2.5 py-2 text-xs"
              >
                <option value="Needs">Needs</option>
                <option value="Wants">Wants</option>
                <option value="Savings">Savings</option>
                <option value="Uncategorized">Uncategorized</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="block font-medium text-zinc-600">Subcategory</label>
              <input
                type="text"
                value={subcategory}
                onChange={(e) => setSubcategory(e.target.value)}
                placeholder="e.g. Groceries, Dining"
                className="w-full bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block font-medium text-zinc-600">Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add personal notes..."
              className="w-full bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-3 py-2 text-xs"
            />
          </div>

          {/* Extracted Metadata */}
          <div className="rounded-xl bg-[#f6f7f4] border border-[#e5e8e3] p-3 space-y-1.5 text-[11px] text-zinc-600">
            <div className="flex items-center gap-1.5 font-semibold text-[#111814]">
              <Mail className="w-3.5 h-3.5 text-emerald-700" /> Source Metadata
            </div>
            <div>
              <strong>Original Merchant:</strong> {transaction.originalMerchant}
            </div>
            {transaction.emailSubject && (
              <div>
                <strong>Email Subject:</strong> {transaction.emailSubject}
              </div>
            )}
            {transaction.lineItems && (
              <div>
                <strong>Line Items:</strong> {transaction.lineItems}
              </div>
            )}
            {transaction.transactionReference && (
              <div>
                <strong>Reference:</strong> {transaction.transactionReference}
              </div>
            )}
          </div>

          {/* Audit Log */}
          {transaction.auditLog && transaction.auditLog.length > 0 && (
            <div className="rounded-xl bg-[#f6f7f4] border border-[#e5e8e3] p-3 space-y-2 text-[11px]">
              <div className="flex items-center gap-1.5 font-semibold text-[#111814]">
                <History className="w-3.5 h-3.5 text-zinc-600" /> Edit History
              </div>
              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                {transaction.auditLog
                  .slice()
                  .reverse()
                  .map((entry, idx) => (
                    <div key={idx} className="text-zinc-600 border-l-2 border-emerald-500/40 pl-2">
                      <span className="font-medium text-[#111814]">{entry.field}</span>:{" "}
                      <span className="line-through text-zinc-400">{entry.oldValue || "empty"}</span>{" "}
                      → <span className="text-emerald-800">{entry.newValue}</span>
                      <div className="text-[10px] text-zinc-400">
                        {new Date(entry.timestamp).toLocaleString()}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#e5e8e3]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await onDelete(transaction.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1 text-red-600 hover:bg-red-50 px-2.5 py-1.5 rounded-lg font-medium transition"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete
              </button>
              <button
                type="button"
                onClick={() => onCreateRule({ ...transaction, merchant, primaryCategory, subcategory })}
                className="inline-flex items-center gap-1 text-emerald-800 hover:bg-emerald-50 px-2.5 py-1.5 rounded-lg font-medium transition"
              >
                <Sparkles className="w-3.5 h-3.5" /> Save as Rule
              </button>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 bg-[#12372A] hover:bg-emerald-900 disabled:opacity-50 text-white px-4 py-2 rounded-lg font-medium transition"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {saving ? "Saving..." : "Save & Confirm"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
