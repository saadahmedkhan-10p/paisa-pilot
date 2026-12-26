"use client";

import React, { useState } from "react";
import type { BudgetUtilization } from "@/lib/insights";

interface BudgetManagerProps {
  currency: string;
  budgets: BudgetUtilization[];
  onAddBudget: (payload: {
    scope: "overall" | "category" | "subcategory";
    target: string;
    limit: number;
    currency: string;
  }) => Promise<void>;
  onEditBudget: (
    id: string,
    payload: {
      scope: "overall" | "category" | "subcategory";
      target: string;
      limit: number;
    }
  ) => Promise<void>;
  onDeleteBudget: (id: string) => Promise<void>;
}

export function BudgetManager({
  currency,
  budgets,
  onAddBudget,
  onEditBudget,
  onDeleteBudget,
}: BudgetManagerProps) {
  const [showForm, setShowForm] = useState(false);
  const [scope, setScope] = useState<"overall" | "category" | "subcategory">("overall");
  const [target, setTarget] = useState("overall");
  const [limit, setLimit] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editScope, setEditScope] = useState<"overall" | "category" | "subcategory">("overall");
  const [editTarget, setEditTarget] = useState("");
  const [editLimit, setEditLimit] = useState("");

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const limitNum = parseFloat(limit);
    if (isNaN(limitNum) || limitNum <= 0) return;
    await onAddBudget({
      scope,
      target: scope === "overall" ? "overall" : target,
      limit: limitNum,
      currency,
    });
    setLimit("");
    setShowForm(false);
  };

  const handleSaveEdit = async (id: string) => {
    const limitNum = parseFloat(editLimit);
    if (isNaN(limitNum) || limitNum <= 0) return;
    await onEditBudget(id, {
      scope: editScope,
      target: editScope === "overall" ? "overall" : editTarget,
      limit: limitNum,
    });
    setEditingId(null);
  };

  return (
    <div className="rounded-2xl border border-[#e5e8e3] bg-white shadow-sm p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[#111814]">Monthly Budgets ({currency})</h3>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="text-xs font-medium text-emerald-700 hover:underline"
        >
          {showForm ? "Cancel" : "+ Set Budget"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="flex flex-wrap gap-2 items-end text-xs">
          <select
            value={scope}
            onChange={(e) => {
              const s = e.target.value as "overall" | "category" | "subcategory";
              setScope(s);
              if (s === "overall") setTarget("overall");
              else if (s === "category") setTarget("Needs");
              else setTarget("Groceries");
            }}
            className="bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-2.5 py-1.5"
          >
            <option value="overall">Overall</option>
            <option value="category">Category</option>
            <option value="subcategory">Subcategory</option>
          </select>
          {scope !== "overall" && (
            <input
              type="text"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="Target (e.g. Needs, Groceries)"
              className="bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-2.5 py-1.5"
            />
          )}
          <input
            type="number"
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            placeholder="Monthly limit"
            className="bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-2.5 py-1.5 w-32"
            required
          />
          <button
            type="submit"
            className="bg-[#12372A] hover:bg-emerald-900 text-white px-3 py-1.5 rounded-lg font-medium"
          >
            Save
          </button>
        </form>
      )}

      {budgets.length === 0 ? (
        <p className="text-xs text-zinc-500">No budgets configured for {currency}.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {budgets.map((bu) => (
            <div
              key={bu.budget.id}
              className="rounded-xl border border-[#e5e8e3] bg-[#f6f7f4] p-3.5 space-y-2 text-xs"
            >
              {editingId === bu.budget.id ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <select
                      value={editScope}
                      onChange={(e) =>
                        setEditScope(e.target.value as "overall" | "category" | "subcategory")
                      }
                      className="bg-white border border-[#e5e8e3] text-[#111814] rounded-lg px-2 py-1 text-xs"
                    >
                      <option value="overall">Overall</option>
                      <option value="category">Category</option>
                      <option value="subcategory">Subcategory</option>
                    </select>
                    {editScope !== "overall" && (
                      <input
                        type="text"
                        value={editTarget}
                        onChange={(e) => setEditTarget(e.target.value)}
                        className="bg-white border border-[#e5e8e3] text-[#111814] rounded-lg px-2 py-1 text-xs flex-1"
                      />
                    )}
                    <input
                      type="number"
                      value={editLimit}
                      onChange={(e) => setEditLimit(e.target.value)}
                      className="bg-white border border-[#e5e8e3] text-[#111814] rounded-lg px-2 py-1 text-xs w-24"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(bu.budget.id)}
                      className="bg-[#12372A] hover:bg-emerald-900 text-white px-2.5 py-1 rounded-md text-xs font-medium"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="bg-white border border-[#e5e8e3] hover:bg-zinc-100 text-[#111814] px-2.5 py-1 rounded-md text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#111814]">
                      {bu.budget.target}{" "}
                      <span className="text-zinc-500 font-normal">({bu.budget.scope})</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-semibold ${
                          bu.status === "exceeded"
                            ? "text-red-700"
                            : bu.status === "approaching"
                            ? "text-amber-700"
                            : "text-emerald-700"
                        }`}
                      >
                        {bu.pctConsumed}%
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(bu.budget.id);
                          setEditScope(bu.budget.scope);
                          setEditTarget(bu.budget.target);
                          setEditLimit(String(bu.budget.limit));
                        }}
                        className="text-zinc-500 hover:text-[#111814]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteBudget(bu.budget.id)}
                        className="text-zinc-500 hover:text-red-600"
                        aria-label="Delete budget"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                  <div className="h-2 w-full bg-zinc-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        bu.status === "exceeded"
                          ? "bg-red-500"
                          : bu.status === "approaching"
                          ? "bg-amber-500"
                          : "bg-emerald-600"
                      }`}
                      style={{ width: `${Math.min(100, bu.pctConsumed)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-zinc-600">
                    <span>
                      Used: {currency} {bu.used.toFixed(0)}
                    </span>
                    <span>
                      Remaining: {currency} {bu.remaining.toFixed(0)}
                    </span>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
