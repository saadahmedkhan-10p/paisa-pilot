"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  MailCheck,
  PieChart,
  Play,
  Repeat,
  ShieldCheck,
} from "lucide-react";
import { PaisaPilotLogo } from "./PaisaPilotLogo";

interface LandingPageProps {
  onStartDemo: () => void;
  onOpenOwnerLogin: () => void;
}

const SAMPLE_ROWS = [
  {
    merchant: "Careem",
    bucket: "Needs",
    bucketClass: "bg-emerald-50 text-emerald-900 border-emerald-200",
    meta: "Fwd: HBL Visa Alert · Nested MIME",
    amount: "-PKR 1,480",
    amountClass: "text-[#111814]",
  },
  {
    merchant: "Figma Pro",
    bucket: "Wants",
    bucketClass: "bg-amber-50 text-amber-900 border-amber-200",
    meta: "Wise USD Card · Multi-currency",
    amount: "-USD 15.00",
    amountClass: "text-[#111814]",
  },
  {
    merchant: "Daraz Reversal",
    bucket: "Refund",
    bucketClass: "bg-sky-50 text-sky-900 border-sky-200",
    meta: "Meezan Credit · Auto-netted",
    amount: "+PKR 6,400",
    amountClass: "text-emerald-700",
  },
  {
    merchant: "Meezan → Nayapay",
    bucket: "Transfer",
    bucketClass: "bg-zinc-100 text-zinc-700 border-zinc-200",
    meta: "IBFT Receipt · Excluded from spend",
    amount: "PKR 25,000",
    amountClass: "text-zinc-500",
  },
];

export function LandingPage({ onStartDemo, onOpenOwnerLogin }: LandingPageProps) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleWaitlistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    const trimmed = email.trim();
    if (!trimmed) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed, source: "landing" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(data.error || "Could not join waitlist. Please try again.");
        return;
      }
      setEmail("");
      setStatusMessage(
        data.alreadyJoined
          ? "You're already on the 2027 early access list."
          : "You're on the list. We'll notify you when your private workspace opens."
      );
    } catch {
      setErrorMessage("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f7f4] text-[#111814]">
      {/* Sticky Mobile-First Top Nav */}
      <header className="sticky top-0 z-30 bg-[#f6f7f4]/95 backdrop-blur border-b border-[#e5e8e3]">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <PaisaPilotLogo className="w-8 h-8 shrink-0" />
            <div className="min-w-0">
              <span className="block font-semibold text-sm sm:text-base text-[#111814] leading-tight truncate">
                PaisaPilot
              </span>
              <span className="hidden sm:block text-[11px] text-emerald-800 font-medium">
                Your money. Your direction.
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenOwnerLogin}
              className="min-h-[40px] px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:text-[#111814] transition"
            >
              Owner Login
            </button>
            <button
              type="button"
              onClick={onStartDemo}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-lg bg-[#12372A] hover:bg-emerald-900 text-white px-3.5 py-2 text-xs font-semibold transition"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Try Demo</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="max-w-6xl mx-auto px-4 py-7 sm:py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Left Column */}
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white border border-[#e5e8e3] px-3 py-1.5 text-xs text-[#12372A] font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-600 shrink-0" />
              <span>New Year 2027 · Make financial freedom your goal</span>
            </div>

            <h1 className="font-[family-name:var(--font-display)] text-3xl sm:text-4xl lg:text-[44px] font-semibold tracking-tight leading-[1.15] text-[#111814]">
              Catches the nested &amp; forwarded email transactions paid apps miss.
            </h1>

            <p className="text-sm sm:text-base text-zinc-600 leading-relaxed">
              It’s the start of 2027—you can’t build financial freedom on blind spots. PaisaPilot
              connects to Gmail, unpacks nested bank alerts across{" "}
              <strong className="text-[#111814] font-medium">PKR, USD, EUR, and AED</strong>, and
              organizes your real spending with zero bank logins.
            </p>

            {/* Primary CTA */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onStartDemo}
                className="w-full sm:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#12372A] hover:bg-emerald-900 text-white px-5 py-3 text-sm font-semibold shadow-sm transition"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Try Interactive Demo</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-xs text-zinc-500 text-center sm:text-left">
                Instant sample ledger · Works on mobile · No signup
              </span>
            </div>

            {/* Waitlist Form */}
            <div className="pt-2 space-y-2">
              <form
                onSubmit={handleWaitlistSubmit}
                className="rounded-xl bg-white border border-[#e5e8e3] p-2.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shadow-sm"
              >
                <label htmlFor="waitlist-email" className="sr-only">
                  Email address for early access
                </label>
                <input
                  id="waitlist-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email for early access..."
                  inputMode="email"
                  className="flex-1 min-h-[44px] rounded-lg bg-[#f6f7f4] border border-[#e5e8e3] px-3 py-2 text-sm text-[#111814] placeholder:text-zinc-500 focus:outline-none focus:border-[#12372A]"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[44px] rounded-lg bg-white hover:bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] disabled:opacity-50 px-4 py-2 text-xs sm:text-sm font-semibold transition whitespace-nowrap"
                >
                  {submitting ? "Joining..." : "Join 2027 Waitlist"}
                </button>
              </form>
              {statusMessage && (
                <p className="flex items-center gap-1.5 text-xs text-emerald-700 font-medium">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{statusMessage}</span>
                </p>
              )}
              {errorMessage && <p className="text-xs text-red-600 font-medium">{errorMessage}</p>}
            </div>
          </div>

          {/* Right Column: Interactive Sample Preview */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl bg-white border border-[#e5e8e3] shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-[#e5e8e3] bg-[#EDF2E9]/60 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <MailCheck className="w-4 h-4 text-[#12372A] shrink-0" />
                  <span className="text-xs sm:text-sm font-semibold text-[#111814] truncate">
                    Nested Email Extraction Preview
                  </span>
                </div>
                <span className="font-[family-name:var(--font-mono)] text-[11px] rounded-full bg-emerald-100 text-emerald-900 px-2.5 py-0.5 shrink-0">
                  2027-01
                </span>
              </div>

              <div className="p-4 sm:p-5 bg-[#12372A] text-white flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] text-emerald-200/80 uppercase tracking-wider">
                    Monthly Surplus · PKR
                  </div>
                  <div className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-semibold mt-0.5">
                    PKR 277,448
                  </div>
                </div>
                <span className="inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-emerald-200">
                  ↗ 92.5% tracked cleanly
                </span>
              </div>

              <div className="divide-y divide-[#e5e8e3]">
                {SAMPLE_ROWS.map((row) => (
                  <div
                    key={row.merchant}
                    className="px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-[#111814] truncate">
                          {row.merchant}
                        </span>
                        <span
                          className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${row.bucketClass}`}
                        >
                          {row.bucket}
                        </span>
                      </div>
                      <div className="font-[family-name:var(--font-mono)] text-[11px] text-zinc-500 truncate mt-0.5">
                        {row.meta}
                      </div>
                    </div>
                    <span
                      className={`font-[family-name:var(--font-mono)] text-xs sm:text-sm font-semibold shrink-0 ${row.amountClass}`}
                    >
                      {row.amount}
                    </span>
                  </div>
                ))}
              </div>

              <div className="px-4 py-3 bg-[#f6f7f4] border-t border-[#e5e8e3] flex items-center justify-between gap-2">
                <span className="text-xs text-zinc-600">
                  Want to filter, edit buckets, or test the What-If simulator?
                </span>
                <button
                  type="button"
                  onClick={onStartDemo}
                  className="text-xs font-semibold text-[#12372A] hover:underline shrink-0"
                >
                  Open full demo →
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Highlights */}
        <section className="border-t border-[#e5e8e3] bg-white py-10 sm:py-14">
          <div className="max-w-6xl mx-auto px-4 space-y-6">
            <div className="max-w-2xl space-y-1.5">
              <h2 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-semibold text-[#111814]">
                Built for real-world, multi-bank inboxes
              </h2>
              <p className="text-sm text-zinc-600">
                Most expense trackers break on forwarded receipts, local bank alerts, or currency
                splits. PaisaPilot handles them out of the box.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <article className="rounded-xl bg-[#f6f7f4] border border-[#e5e8e3] p-5 space-y-2">
                <div className="flex items-center gap-2 text-[#12372A]">
                  <MailCheck className="w-5 h-5" />
                  <h3 className="font-semibold text-sm text-[#111814]">
                    Nested &amp; forwarded email parsing
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                  Unpacks forwarded bank alerts, HTML tables, and nested MIME parts—grabbing the
                  true Grand Total while ignoring subtotals and balances.
                </p>
              </article>

              <article className="rounded-xl bg-[#f6f7f4] border border-[#e5e8e3] p-5 space-y-2">
                <div className="flex items-center gap-2 text-[#12372A]">
                  <Coins className="w-5 h-5" />
                  <h3 className="font-semibold text-sm text-[#111814]">
                    Multi-currency (PKR, USD, EUR, AED)
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                  Keeps every transaction in its original currency while letting you switch your
                  dashboard view cleanly between PKR, USD, and more.
                </p>
              </article>

              <article className="rounded-xl bg-[#f6f7f4] border border-[#e5e8e3] p-5 space-y-2">
                <div className="flex items-center gap-2 text-[#12372A]">
                  <Repeat className="w-5 h-5" />
                  <h3 className="font-semibold text-sm text-[#111814]">
                    Refund &amp; transfer separation
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                  Links refunds back to original purchases and excludes self-transfers so your real
                  monthly spend is never inflated.
                </p>
              </article>

              <article className="rounded-xl bg-[#f6f7f4] border border-[#e5e8e3] p-5 space-y-2">
                <div className="flex items-center gap-2 text-[#12372A]">
                  <PieChart className="w-5 h-5" />
                  <h3 className="font-semibold text-sm text-[#111814]">50/30/20 + What-If</h3>
                </div>
                <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                  Tracks Needs, Wants, and Savings with budget alerts, recurring bill detection,
                  and a live What-If simulator.
                </p>
              </article>

              <article className="rounded-xl bg-[#f6f7f4] border border-[#e5e8e3] p-5 space-y-2 sm:col-span-2 lg:col-span-2">
                <div className="flex items-center gap-2 text-[#12372A]">
                  <ShieldCheck className="w-5 h-5" />
                  <h3 className="font-semibold text-sm text-[#111814]">
                    Zero bank logins · Privacy-first
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                  Never hand over your banking passwords. PaisaPilot reads transaction alerts via
                  your own Gmail workspace, protects your ledger behind a PIN lock, and exports to
                  CSV anytime.
                </p>
              </article>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#e5e8e3] bg-[#f6f7f4] py-5">
        <div className="max-w-6xl mx-auto px-4 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500">
          <span>PaisaPilot — Your money. Your direction.</span>
          <button
            type="button"
            onClick={onOpenOwnerLogin}
            className="text-zinc-600 hover:text-[#111814] font-medium transition"
          >
            Owner Login →
          </button>
        </div>
      </footer>
    </div>
  );
}
