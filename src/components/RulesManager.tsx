"use client";

import React from "react";
import type { CategoryRule } from "@/lib/types";

interface RulesManagerProps {
  rules: CategoryRule[];
  onToggleRule: (rule: CategoryRule) => Promise<void>;
  onDeleteRule: (id: string) => Promise<void>;
}

export function RulesManager({ rules, onToggleRule, onDeleteRule }: RulesManagerProps) {
  return (
    <section className="rounded-2xl border border-[#e5e8e3] bg-white shadow-sm p-4 space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-[#111814]">
          User Categorization Rules ({rules.length})
        </h2>
        <p className="text-[11px] text-zinc-500">
          Rules automatically classify future Gmail syncs and manual entries for matching merchants.
        </p>
      </div>

      {rules.length === 0 ? (
        <p className="text-xs text-zinc-500 py-4 text-center">
          No custom rules saved yet. Edit any transaction or use the Review Queue to create one.
        </p>
      ) : (
        <div className="space-y-2">
          {rules.map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between bg-[#f6f7f4] border border-[#e5e8e3] px-3.5 py-2.5 rounded-xl text-xs"
            >
              <div>
                <span className="font-semibold text-[#111814]">{r.pattern}</span>{" "}
                <span className="text-zinc-600">
                  ({r.type}) → {r.bucket} / {r.subCategory}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleRule(r)}
                  className={`px-2.5 py-1 rounded-md font-medium border ${
                    r.enabled === false
                      ? "bg-zinc-100 text-zinc-600 border-zinc-200"
                      : "bg-emerald-50 text-emerald-800 border-emerald-200"
                  }`}
                >
                  {r.enabled === false ? "Disabled" : "Enabled"}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteRule(r.id)}
                  className="text-zinc-500 hover:text-red-600 px-2 py-1"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
