"use client";

import React, { useState } from "react";
import type { MonthlyTrendPoint } from "@/lib/insights";

interface TrendChartProps {
  trend: MonthlyTrendPoint[];
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
}

export function TrendChart({ trend, selectedMonth, onSelectMonth }: TrendChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (trend.length === 0) return null;

  const maxVal = Math.max(
    1,
    ...trend.flatMap((pt) => [pt.income, pt.netExpenses, Math.abs(pt.surplus)])
  );

  const chartHeight = 180;
  const barAreaHeight = 140;

  return (
    <section className="rounded-2xl border border-[#e5e8e3] bg-white shadow-sm p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[#111814]">6-Month Financial Trend</h2>
          <p className="text-[11px] text-zinc-500">
            Hover for details · Click any month to inspect its breakdown
          </p>
        </div>
        <div className="flex items-center gap-4 text-[11px] text-zinc-600">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 inline-block" /> Income
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" /> Net Expenses
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-sky-600 inline-block" /> Surplus
          </span>
        </div>
      </div>

      {/* Interactive SVG/Flex Bar Chart */}
      <div className="relative pt-2">
        <div
          className="grid gap-3 items-end"
          style={{
            gridTemplateColumns: `repeat(${trend.length}, minmax(0, 1fr))`,
            minHeight: `${chartHeight}px`,
          }}
        >
          {trend.map((pt, idx) => {
            const isSelected = pt.month === selectedMonth;
            const isHovered = hoveredIdx === idx;
            const incH = Math.max(4, Math.round((pt.income / maxVal) * barAreaHeight));
            const expH = Math.max(4, Math.round((pt.netExpenses / maxVal) * barAreaHeight));
            const surH = Math.max(4, Math.round((Math.abs(pt.surplus) / maxVal) * barAreaHeight));

            return (
              <div
                key={pt.month}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => onSelectMonth(pt.month)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectMonth(pt.month);
                  }
                }}
                className={`relative group cursor-pointer rounded-xl p-2.5 transition border ${
                  isSelected
                    ? "bg-[#12372A]/5 border-[#12372A] ring-1 ring-[#12372A]/30"
                    : isHovered
                    ? "bg-[#f6f7f4] border-zinc-300"
                    : "bg-[#f6f7f4]/60 border-transparent hover:border-zinc-200"
                }`}
              >
                {/* Floating Tooltip */}
                {isHovered && (
                  <div className="absolute z-20 bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 rounded-xl bg-[#111814] text-white p-2.5 text-[11px] shadow-xl pointer-events-none space-y-1">
                    <div className="font-semibold text-emerald-300 border-b border-white/10 pb-1">
                      {pt.month} {isSelected ? "(Active)" : ""}
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-300">Income:</span>
                      <span className="font-mono text-emerald-300">{pt.income.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-300">Net Spent:</span>
                      <span className="font-mono text-amber-300">{pt.netExpenses.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-300">Refunds:</span>
                      <span className="font-mono text-sky-300">{pt.refunds.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                    </div>
                    <div className="flex justify-between border-t border-white/10 pt-1 font-semibold">
                      <span>Surplus:</span>
                      <span className={pt.surplus >= 0 ? "text-emerald-300" : "text-red-300"}>
                        {pt.surplus.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </span>
                    </div>
                  </div>
                )}

                {/* Bars */}
                <div
                  className="flex items-end justify-center gap-1.5 w-full"
                  style={{ height: `${barAreaHeight}px` }}
                >
                  <div
                    className="w-3 sm:w-4 rounded-t-md bg-emerald-600 transition-all duration-300"
                    style={{ height: `${pt.income > 0 ? incH : 2}px` }}
                    title={`Income: ${pt.income.toFixed(0)}`}
                  />
                  <div
                    className="w-3 sm:w-4 rounded-t-md bg-amber-500 transition-all duration-300"
                    style={{ height: `${pt.netExpenses > 0 ? expH : 2}px` }}
                    title={`Net Expenses: ${pt.netExpenses.toFixed(0)}`}
                  />
                  <div
                    className={`w-3 sm:w-4 rounded-t-md transition-all duration-300 ${
                      pt.surplus >= 0 ? "bg-sky-600" : "bg-red-500"
                    }`}
                    style={{ height: `${pt.surplus !== 0 ? surH : 2}px` }}
                    title={`Surplus: ${pt.surplus.toFixed(0)}`}
                  />
                </div>

                {/* Month Label */}
                <div className="mt-2 text-center">
                  <div
                    className={`text-xs font-semibold ${
                      isSelected ? "text-[#12372A]" : "text-[#111814]"
                    }`}
                  >
                    {pt.month}
                  </div>
                  <div
                    className={`text-[10px] font-mono ${
                      pt.surplus >= 0 ? "text-sky-700" : "text-red-600"
                    }`}
                  >
                    {pt.surplus >= 0 ? "+" : ""}
                    {pt.surplus.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
