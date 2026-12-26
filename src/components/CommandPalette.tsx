"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Download, Plus, RefreshCw, Search, ShieldCheck, X } from "lucide-react";
import type { DashboardTab } from "./constants";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  merchants: string[];
  onNavigateTab: (tab: DashboardTab) => void;
  onSelectMerchant: (merchant: string) => void;
  onTriggerSync: () => void;
  onToggleAddForm: () => void;
  onExportCsv: () => void;
}

export function CommandPalette({
  open,
  onClose,
  merchants,
  onNavigateTab,
  onSelectMerchant,
  onTriggerSync,
  onToggleAddForm,
  onExportCsv,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const actions = useMemo(
    () => [
      { id: "tab-overview", label: "Go to Overview", icon: ShieldCheck, run: () => onNavigateTab("overview") },
      { id: "tab-activity", label: "Go to Activity & Transactions", icon: Search, run: () => onNavigateTab("activity") },
      { id: "tab-plan", label: "Go to Budgets & Forecast", icon: ShieldCheck, run: () => onNavigateTab("plan") },
      { id: "tab-review", label: "Go to Review Queue", icon: ShieldCheck, run: () => onNavigateTab("review") },
      { id: "tab-rules", label: "Go to Categorization Rules", icon: ShieldCheck, run: () => onNavigateTab("rules") },
      { id: "act-sync", label: "Sync Gmail Now", icon: RefreshCw, run: onTriggerSync },
      { id: "act-add", label: "Add Manual Transaction", icon: Plus, run: onToggleAddForm },
      { id: "act-csv", label: "Export Filtered Transactions to CSV", icon: Download, run: onExportCsv },
    ],
    [onNavigateTab, onTriggerSync, onToggleAddForm, onExportCsv]
  );

  const q = query.trim().toLowerCase();
  const filteredActions = actions.filter((a) => !q || a.label.toLowerCase().includes(q));
  const filteredMerchants = merchants
    .filter((m) => !q || m.toLowerCase().includes(q))
    .slice(0, 6);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-black/30 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white border border-[#e5e8e3] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-4 py-3 border-b border-[#e5e8e3]">
          <Search className="w-4 h-4 text-zinc-400" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to tab, merchant, or action..."
            className="flex-1 text-sm text-[#111814] placeholder:text-zinc-400 outline-none bg-transparent"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-zinc-400 hover:text-[#111814]"
            aria-label="Close command palette"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-3 text-xs">
          {filteredActions.length > 0 && (
            <div>
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Actions & Navigation
              </div>
              {filteredActions.map((act) => {
                const Icon = act.icon;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => {
                      act.run();
                      onClose();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-[#111814] hover:bg-[#f6f7f4] transition"
                  >
                    <Icon className="w-3.5 h-3.5 text-emerald-700" />
                    <span>{act.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {filteredMerchants.length > 0 && (
            <div>
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Filter by Merchant
              </div>
              {filteredMerchants.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    onSelectMerchant(m);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-[#111814] hover:bg-[#f6f7f4] transition"
                >
                  <span>{m}</span>
                  <span className="text-[10px] text-zinc-400">Filter Activity</span>
                </button>
              ))}
            </div>
          )}

          {filteredActions.length === 0 && filteredMerchants.length === 0 && (
            <div className="py-6 text-center text-zinc-500">No matching commands or merchants.</div>
          )}
        </div>
      </div>
    </div>
  );
}
