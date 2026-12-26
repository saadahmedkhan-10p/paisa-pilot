"use client";

import React, { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import type { MerchantStat } from "@/lib/insights";

interface TopMerchantsCardProps {
  currency: string;
  merchants: MerchantStat[];
  merchantSort: "spent" | "count";
  onChangeSort: (sort: "spent" | "count") => void;
  onSelectMerchant: (merchant: string) => void;
}

export function TopMerchantsCard({
  currency,
  merchants,
  merchantSort,
  onChangeSort,
  onSelectMerchant,
}: TopMerchantsCardProps) {
  const [showAll, setShowAll] = useState(false);

  if (merchants.length === 0) return null;

  const sorted = [...merchants].sort((a, b) =>
    merchantSort === "count" ? b.count - a.count : b.totalSpent - a.totalSpent
  );
  const visible = showAll ? sorted : sorted.slice(0, 6);

  return (
    <div className="rounded-2xl border border-[#e5e8e3] bg-white shadow-sm p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#111814]">Top Merchants ({currency})</h3>
          <p className="text-[11px] text-zinc-500">Click any merchant to view its transactions</p>
        </div>
        <div className="flex items-center gap-2">
          {sorted.length > 6 && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="text-xs text-emerald-700 hover:underline font-medium"
            >
              {showAll ? "Show Top 6" : `Show All (${sorted.length})`}
            </button>
          )}
          <select
            value={merchantSort}
            onChange={(e) => onChangeSort(e.target.value as "spent" | "count")}
            className="bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-2.5 py-1 text-xs"
          >
            <option value="spent">Highest Spend</option>
            <option value="count">Transaction Count</option>
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="text-zinc-500 border-b border-[#e5e8e3]">
            <tr>
              <th className="py-2 font-medium">Merchant</th>
              <th className="py-2 text-right font-medium">Txns</th>
              <th className="py-2 text-right font-medium">Avg</th>
              <th className="py-2 text-right font-medium">Share</th>
              <th className="py-2 text-right font-medium">Total Spent</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e5e8e3]/70">
            {visible.map((m) => (
              <tr
                key={m.merchant}
                onClick={() => onSelectMerchant(m.merchant)}
                className="group cursor-pointer hover:bg-[#f6f7f4] transition"
              >
                <td className="py-2.5 font-medium text-[#111814] flex items-center gap-1.5">
                  <span>{m.merchant}</span>
                  <ArrowUpRight className="w-3 h-3 text-zinc-400 opacity-0 group-hover:opacity-100 transition" />
                </td>
                <td className="py-2.5 text-right text-zinc-600">{m.count}</td>
                <td className="py-2.5 text-right text-zinc-600 font-mono">
                  {m.averageAmount.toFixed(0)}
                </td>
                <td className="py-2.5 text-right text-zinc-600">
                  <div className="inline-flex items-center gap-1.5">
                    <div className="w-12 h-1.5 bg-zinc-100 rounded-full overflow-hidden hidden sm:block">
                      <div
                        className="h-full bg-[#12372A]"
                        style={{ width: `${Math.min(100, m.pctOfExpenses)}%` }}
                      />
                    </div>
                    <span>{m.pctOfExpenses}%</span>
                  </div>
                </td>
                <td className="py-2.5 text-right font-mono font-semibold text-[#111814]">
                  {currency} {m.totalSpent.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
