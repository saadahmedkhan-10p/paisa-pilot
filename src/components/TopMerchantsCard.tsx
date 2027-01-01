"use client";

import React, { useMemo, useState } from "react";
import { ArrowUpRight, ChevronDown, ChevronRight } from "lucide-react";
import type { MerchantStat } from "@/lib/insights";
import type { Transaction } from "@/lib/types";
import { BUCKET_COLORS } from "./constants";

interface TopMerchantsCardProps {
  currency: string;
  merchants: MerchantStat[];
  transactions: Transaction[];
  merchantSort: "spent" | "count";
  onChangeSort: (sort: "spent" | "count") => void;
  onSelectMerchant: (merchant: string) => void;
  onInspectTransaction: (tx: Transaction) => void;
}

export function TopMerchantsCard({
  currency,
  merchants,
  transactions,
  merchantSort,
  onChangeSort,
  onSelectMerchant,
  onInspectTransaction,
}: TopMerchantsCardProps) {
  const [showAll, setShowAll] = useState(false);
  const [expandedMerchant, setExpandedMerchant] = useState<string | null>(null);

  const txByMerchant = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const tx of transactions) {
      if (tx.currency.toUpperCase() !== currency.toUpperCase()) continue;
      if (tx.transactionType !== "EXPENSE") continue;
      const list = map.get(tx.merchant) || [];
      list.push(tx);
      map.set(tx.merchant, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => b.transactionDate.localeCompare(a.transactionDate));
    }
    return map;
  }, [transactions, currency]);

  if (merchants.length === 0) return null;

  const sorted = [...merchants].sort((a, b) =>
    merchantSort === "count" ? b.count - a.count : b.totalSpent - a.totalSpent
  );
  const visible = showAll ? sorted : sorted.slice(0, 6);

  const toggleMerchant = (merchant: string) => {
    setExpandedMerchant((prev) => (prev === merchant ? null : merchant));
  };

  return (
    <div className="rounded-2xl border border-[#e5e8e3] bg-white shadow-sm p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#111814]">Top Merchants ({currency})</h3>
          <p className="text-[11px] text-zinc-500">Click any merchant to expand its transactions</p>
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
            {visible.map((m) => {
              const isExpanded = expandedMerchant === m.merchant;
              const merchantTxs = txByMerchant.get(m.merchant) || [];

              return (
                <React.Fragment key={m.merchant}>
                  <tr
                    onClick={() => toggleMerchant(m.merchant)}
                    aria-expanded={isExpanded}
                    className={`group cursor-pointer transition ${
                      isExpanded ? "bg-[#f6f7f4]" : "hover:bg-[#f6f7f4]"
                    }`}
                  >
                    <td className="py-2.5 font-medium text-[#111814] flex items-center gap-1.5">
                      {isExpanded ? (
                        <ChevronDown className="w-3.5 h-3.5 text-[#12372A] shrink-0" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-[#12372A] shrink-0 transition" />
                      )}
                      <span>{m.merchant}</span>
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
                      {currency}{" "}
                      {m.totalSpent.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                  </tr>

                  {isExpanded && (
                    <tr className="bg-[#f6f7f4]/60">
                      <td colSpan={5} className="px-3 py-2.5">
                        <div className="rounded-xl border border-[#e5e8e3] bg-white divide-y divide-[#e5e8e3]/70 overflow-hidden">
                          {merchantTxs.length === 0 ? (
                            <div className="px-3 py-2.5 text-[11px] text-zinc-500">
                              No transactions found for {m.merchant}.
                            </div>
                          ) : (
                            merchantTxs.map((tx) => (
                              <button
                                key={tx.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onInspectTransaction(tx);
                                }}
                                className="w-full px-3 py-2 flex items-center justify-between gap-3 text-left hover:bg-[#f6f7f4]/80 transition"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-mono text-[11px] text-zinc-500">
                                      {new Date(tx.transactionDate).toLocaleDateString()}
                                    </span>
                                    <span
                                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium border ${
                                        BUCKET_COLORS[tx.primaryCategory] ||
                                        BUCKET_COLORS.Uncategorized
                                      }`}
                                    >
                                      {tx.primaryCategory}
                                    </span>
                                    {tx.subcategory && (
                                      <span className="text-[11px] text-zinc-500 truncate">
                                        {tx.subcategory}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-zinc-600 truncate mt-0.5">
                                    {tx.emailSubject || tx.description || tx.originalMerchant}
                                  </div>
                                </div>
                                <span className="font-mono text-xs font-semibold text-[#111814] shrink-0">
                                  {tx.currency}{" "}
                                  {tx.amount.toLocaleString(undefined, {
                                    minimumFractionDigits: 2,
                                  })}
                                </span>
                              </button>
                            ))
                          )}
                          <div className="px-3 py-1.5 bg-[#f6f7f4]/70 flex justify-end">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectMerchant(m.merchant);
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#12372A] hover:underline"
                            >
                              <span>View in Activity</span>
                              <ArrowUpRight className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
