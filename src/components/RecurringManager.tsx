"use client";

import React, { useState } from "react";
import { CalendarClock, CheckCircle2 } from "lucide-react";
import type { ForecastWindow, RecurringSuggestion, UpcomingSummary } from "@/lib/recurring";
import type { BucketCategory, RecurrenceFrequency, RecurringCommitment } from "@/lib/types";

interface RecurringManagerProps {
  commitments: RecurringCommitment[];
  suggestions: RecurringSuggestion[];
  upcoming: UpcomingSummary | null;
  forecasts: ForecastWindow[];
  onConfirmSuggestion: (s: RecurringSuggestion) => Promise<void>;
  onDismissSuggestion: (key: string) => Promise<void>;
  onAddRecurring: (payload: {
    name: string;
    amount: number;
    isVariableAmount: boolean;
    transactionType: "EXPENSE" | "INCOME";
    primaryCategory: BucketCategory;
    frequency: RecurrenceFrequency;
    nextDueDate: string;
  }) => Promise<void>;
  onToggleCommitment: (c: RecurringCommitment) => Promise<void>;
  onDeleteCommitment: (id: string) => Promise<void>;
}

export function RecurringManager({
  commitments,
  suggestions,
  upcoming,
  forecasts,
  onConfirmSuggestion,
  onDismissSuggestion,
  onAddRecurring,
  onToggleCommitment,
  onDeleteCommitment,
}: RecurringManagerProps) {
  const [showForm, setShowForm] = useState(false);
  const [recName, setRecName] = useState("");
  const [recAmount, setRecAmount] = useState("");
  const [recType, setRecType] = useState<"EXPENSE" | "INCOME">("EXPENSE");
  const [recFreq, setRecFreq] = useState<RecurrenceFrequency>("monthly");
  const [recDueDate, setRecDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [recCategory, setRecCategory] = useState<BucketCategory>("Needs");
  const [recVariable, setRecVariable] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(recAmount);
    if (!recName.trim() || isNaN(amt) || amt <= 0) return;
    await onAddRecurring({
      name: recName.trim(),
      amount: amt,
      isVariableAmount: recVariable,
      transactionType: recType,
      primaryCategory: recCategory,
      frequency: recFreq,
      nextDueDate: recDueDate,
    });
    setRecName("");
    setRecAmount("");
    setShowForm(false);
  };

  const upcomingItems = upcoming ? [...upcoming.due7Days, ...upcoming.due30Days] : [];

  return (
    <div id="plan-section" className="space-y-4">
      {/* Cash-Flow Forecast & Upcoming Commitments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-[#e5e8e3] bg-white shadow-sm p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#111814]">
              Cash-Flow Forecast (Expected Future)
            </h2>
            <span className="text-[11px] text-zinc-500">Not actual bank balance</span>
          </div>
          {commitments.filter((c) => c.status === "confirmed").length === 0 ? (
            <p className="text-xs text-zinc-500">
              Confirm a detected pattern or add a recurring payment to see 7, 30, and 90-day
              forecasts.
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              {forecasts.map((f) => {
                const inc = Object.values(f.expectedIncome).reduce((s, v) => s + v, 0);
                const exp = Object.values(f.expectedExpenses).reduce((s, v) => s + v, 0);
                const net = inc - exp;
                return (
                  <div
                    key={f.days}
                    className="rounded-xl border border-[#e5e8e3] bg-[#f6f7f4] p-3 text-xs space-y-1"
                  >
                    <div className="font-semibold text-[#111814]">Next {f.days}d</div>
                    <div className="text-emerald-700 font-mono">+{inc.toFixed(0)}</div>
                    <div className="text-amber-700 font-mono">-{exp.toFixed(0)}</div>
                    <div
                      className={`font-bold font-mono pt-1 border-t border-[#e5e8e3] ${
                        net >= 0 ? "text-sky-700" : "text-red-600"
                      }`}
                    >
                      Net: {net.toFixed(0)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#e5e8e3] bg-white shadow-sm p-4 space-y-3">
          <div className="flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-[#12372A]" />
            <h2 className="text-sm font-semibold text-[#111814]">
              Upcoming 30-Day Commitments
            </h2>
          </div>
          {upcomingItems.length === 0 ? (
            <p className="text-xs text-zinc-500">No upcoming confirmed commitments in the next 30 days.</p>
          ) : (
            <div className="space-y-2 text-xs max-h-48 overflow-y-auto pr-1">
              {upcomingItems.map((item) => (
                <div
                  key={item.commitment.id}
                  className="flex items-center justify-between bg-[#f6f7f4] border border-[#e5e8e3] px-3 py-2 rounded-xl"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-[#111814]">{item.commitment.name}</span>{" "}
                    <span className="text-zinc-500">
                      ({item.commitment.frequency} ·{" "}
                      {item.daysRemaining <= 0 ? "Due now" : `${item.daysRemaining}d left`})
                    </span>
                    {item.alreadyPaidThisCycle && (
                      <span className="ml-2 inline-flex items-center gap-0.5 text-[10px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-full">
                        <CheckCircle2 className="w-2.5 h-2.5" /> Paid
                      </span>
                    )}
                  </div>
                  <span className="font-mono font-semibold text-[#111814] shrink-0">
                    {item.commitment.currency} {item.commitment.amount.toFixed(0)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recurring Payments Manager */}
      <div className="rounded-2xl border border-[#e5e8e3] bg-white shadow-sm p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#111814]">
            Recurring Payments ({commitments.length} saved · {suggestions.length} suggested)
          </h2>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="text-xs font-medium text-emerald-700 hover:underline"
          >
            {showForm ? "Cancel" : "+ Add Recurring Payment"}
          </button>
        </div>

        {showForm && (
          <form onSubmit={handleSubmit} className="flex flex-wrap gap-2 items-end text-xs">
            <input
              type="text"
              value={recName}
              onChange={(e) => setRecName(e.target.value)}
              placeholder="Name / Merchant"
              className="bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-2.5 py-1.5"
              required
            />
            <input
              type="number"
              value={recAmount}
              onChange={(e) => setRecAmount(e.target.value)}
              placeholder="Amount (PKR)"
              className="bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-2.5 py-1.5 w-28"
              required
            />
            <select
              value={recType}
              onChange={(e) => setRecType(e.target.value as "EXPENSE" | "INCOME")}
              className="bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-2 py-1.5"
            >
              <option value="EXPENSE">EXPENSE</option>
              <option value="INCOME">INCOME</option>
            </select>
            <select
              value={recFreq}
              onChange={(e) => setRecFreq(e.target.value as RecurrenceFrequency)}
              className="bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-2 py-1.5"
            >
              <option value="weekly">Weekly</option>
              <option value="biweekly">Biweekly</option>
              <option value="monthly">Monthly</option>
              <option value="quarterly">Quarterly</option>
              <option value="yearly">Yearly</option>
            </select>
            <input
              type="date"
              value={recDueDate}
              onChange={(e) => setRecDueDate(e.target.value)}
              className="bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-2 py-1.5"
            />
            <select
              value={recCategory}
              onChange={(e) => setRecCategory(e.target.value as BucketCategory)}
              className="bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-2 py-1.5"
            >
              <option value="Needs">Needs</option>
              <option value="Wants">Wants</option>
              <option value="Savings">Savings</option>
              <option value="Uncategorized">Uncategorized</option>
            </select>
            <label className="flex items-center gap-1 text-zinc-600">
              <input
                type="checkbox"
                checked={recVariable}
                onChange={(e) => setRecVariable(e.target.checked)}
                className="accent-[#12372A]"
              />
              Variable
            </label>
            <button
              type="submit"
              className="bg-[#12372A] hover:bg-emerald-900 text-white px-3 py-1.5 rounded-lg font-medium"
            >
              Save
            </button>
          </form>
        )}

        {suggestions.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-semibold text-amber-800">Suggested Recurring Patterns</div>
            {suggestions.map((s) => (
              <div
                key={s.key}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-amber-50 border border-amber-200 px-3 py-2.5 rounded-xl text-xs"
              >
                <div>
                  <span className="font-semibold text-[#111814]">{s.name}</span>{" "}
                  <span className="text-zinc-600">
                    ({s.currency} {s.amount.toFixed(0)} · {s.frequency} · {s.evidence.matchCount}{" "}
                    matches · {Math.round(s.confidence * 100)}% conf)
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onConfirmSuggestion(s)}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-1 rounded-md font-medium"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => onDismissSuggestion(s.key)}
                    className="text-zinc-600 hover:text-[#111814] px-2 py-1"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {commitments.length > 0 && (
          <div className="space-y-2">
            {commitments.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between bg-[#f6f7f4] border border-[#e5e8e3] px-3 py-2.5 rounded-xl text-xs"
              >
                <div>
                  <span className="font-semibold text-[#111814]">{c.name}</span>{" "}
                  <span className="text-zinc-600">
                    ({c.currency} {c.amount.toFixed(0)} · {c.frequency} · Next:{" "}
                    {new Date(c.nextDueDate).toLocaleDateString()})
                  </span>
                  {c.isVariableAmount && (
                    <span className="ml-2 px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px]">
                      Variable
                    </span>
                  )}
                  {c.status === "paused" && (
                    <span className="ml-2 text-amber-700 font-medium">[Paused]</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleCommitment(c)}
                    className="text-[#111814] hover:text-emerald-700 font-medium px-2 py-1"
                  >
                    {c.status === "paused" ? "Resume" : "Pause"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteCommitment(c.id)}
                    className="text-zinc-500 hover:text-red-600 px-2 py-1"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
