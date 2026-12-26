"use client";

import React, { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import type { BucketCategory } from "@/lib/types";
import { BAR_COLORS, BUCKET_COLORS, BUCKET_TARGETS, formatMoney } from "./constants";

interface BucketBreakdownProps {
  currency: string;
  income: number;
  byBucket: Record<BucketCategory, number>;
  monthlySurplus: number;
  filterBucket: BucketCategory | "All";
  onToggleBucket: (bucket: BucketCategory) => void;
}

export function BucketBreakdown({
  currency,
  income,
  byBucket,
  monthlySurplus,
  filterBucket,
  onToggleBucket,
}: BucketBreakdownProps) {
  const [showSimulator, setShowSimulator] = useState(false);
  const [wantsCutPct, setWantsCutPct] = useState(0);
  const [needsCutPct, setNeedsCutPct] = useState(0);

  const buckets: BucketCategory[] = ["Needs", "Wants", "Savings", "Uncategorized"];
  const totalOut = buckets.reduce((sum, b) => sum + byBucket[b], 0);

  const simulatedSavings =
    (byBucket.Wants * wantsCutPct) / 100 + (byBucket.Needs * needsCutPct) / 100;
  const projectedSurplus = monthlySurplus + simulatedSavings;
  const projectedSavingsRate =
    income > 0 ? Math.round((projectedSurplus / income) * 100) : null;

  return (
    <div className="space-y-3">
      {/* Stacked Proportion Bar + Simulator Toggle */}
      <div className="rounded-2xl border border-[#e5e8e3] bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-[#111814]">
              50 / 30 / 20 Allocation ({currency})
            </h3>
            <p className="text-[11px] text-zinc-500">
              Click any bucket card to filter transactions below
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowSimulator((s) => !s)}
            className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border transition ${
              showSimulator
                ? "bg-[#12372A] text-white border-[#12372A]"
                : "bg-[#f6f7f4] text-[#111814] border-[#e5e8e3] hover:border-zinc-300"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            {showSimulator ? "Hide What-If Simulator" : "What-If Simulator"}
          </button>
        </div>

        {/* Stacked Distribution Bar */}
        <div className="h-3 w-full rounded-full bg-zinc-100 overflow-hidden flex">
          {buckets.map((bucket) => {
            const pct = totalOut > 0 ? (byBucket[bucket] / totalOut) * 100 : 0;
            if (pct <= 0) return null;
            return (
              <div
                key={bucket}
                className={`${BAR_COLORS[bucket]} h-full transition-all duration-300 cursor-pointer hover:opacity-85`}
                style={{ width: `${pct}%` }}
                title={`${bucket}: ${Math.round(pct)}% (${formatMoney(byBucket[bucket], currency)})`}
                onClick={() => onToggleBucket(bucket)}
              />
            );
          })}
        </div>

        {/* Interactive What-If Simulator */}
        {showSimulator && (
          <div className="rounded-xl bg-[#f6f7f4] border border-[#e5e8e3] p-3.5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <label className="font-medium text-[#111814]">Trim Wants spending</label>
                  <span className="font-mono text-amber-700 font-semibold">-{wantsCutPct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  step={5}
                  value={wantsCutPct}
                  onChange={(e) => setWantsCutPct(Number(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <label className="font-medium text-[#111814]">Optimize Needs spending</label>
                  <span className="font-mono text-emerald-800 font-semibold">-{needsCutPct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={30}
                  step={5}
                  value={needsCutPct}
                  onChange={(e) => setNeedsCutPct(Number(e.target.value))}
                  className="w-full accent-[#12372A] cursor-pointer"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#e5e8e3] text-xs">
              <span className="text-zinc-600">
                Extra monthly savings:{" "}
                <strong className="text-emerald-700 font-mono">
                  +{formatMoney(simulatedSavings, currency)}
                </strong>
              </span>
              <span className="text-zinc-700">
                Projected Surplus:{" "}
                <strong className="text-[#12372A] font-mono">
                  {formatMoney(projectedSurplus, currency)}
                </strong>
                {projectedSavingsRate !== null && (
                  <span className="ml-1.5 text-emerald-700 font-medium">
                    ({projectedSavingsRate}% rate)
                  </span>
                )}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* 4 Clickable Bucket Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {buckets.map((bucket) => {
          const amount = byBucket[bucket];
          const pct = totalOut > 0 ? Math.round((amount / totalOut) * 100) : 0;
          const targetPct = BUCKET_TARGETS[bucket];
          const isSelected = filterBucket === bucket;

          return (
            <button
              type="button"
              key={bucket}
              onClick={() => onToggleBucket(bucket)}
              className={`text-left cursor-pointer rounded-2xl border p-4 bg-white shadow-sm transition ${
                isSelected
                  ? "border-[#12372A] ring-2 ring-[#12372A]/20"
                  : "border-[#e5e8e3] hover:border-zinc-300"
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`text-xs font-medium px-2 py-0.5 rounded-full border ${BUCKET_COLORS[bucket]}`}
                >
                  {bucket}
                </span>
                <span className="text-xs text-zinc-500 font-medium">
                  {pct}%{targetPct ? ` / ${targetPct}%` : ""}
                </span>
              </div>
              <div className="mt-2 text-xl font-bold text-[#111814]">
                {formatMoney(amount, currency)}
              </div>
              <div className="mt-2.5 relative h-1.5 w-full bg-zinc-100 rounded-full overflow-hidden">
                <div className={`h-full ${BAR_COLORS[bucket]}`} style={{ width: `${pct}%` }} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
