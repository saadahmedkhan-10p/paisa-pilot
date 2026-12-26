import type { BucketCategory } from "@/lib/types";

export type DashboardTab = "overview" | "activity" | "plan" | "review" | "rules";

export const BUCKET_COLORS: Record<BucketCategory, string> = {
  Needs: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Wants: "bg-amber-50 text-amber-800 border-amber-200",
  Savings: "bg-sky-50 text-sky-800 border-sky-200",
  Uncategorized: "bg-zinc-100 text-zinc-700 border-zinc-200",
};

export const BAR_COLORS: Record<BucketCategory, string> = {
  Needs: "bg-[#12372A]",
  Wants: "bg-amber-500",
  Savings: "bg-sky-600",
  Uncategorized: "bg-zinc-400",
};

export const BUCKET_TARGETS: Partial<Record<BucketCategory, number>> = {
  Needs: 50,
  Wants: 30,
  Savings: 20,
};

export function formatMoney(amount: number, currency = "", decimals = 2): string {
  const formatted = amount.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return currency ? `${currency} ${formatted}` : formatted;
}
