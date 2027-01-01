"use client";

import React from "react";
import { PaisaPilotLogo } from "./PaisaPilotLogo";

interface LockScreenProps {
  pin: string;
  pinError: string | null;
  onPinChange: (val: string) => void;
  onUnlock: (e: React.FormEvent) => Promise<void>;
  onBack?: () => void;
}

export function LockScreen({ pin, pinError, onPinChange, onUnlock, onBack }: LockScreenProps) {
  return (
    <main className="min-h-screen flex items-center justify-center px-4 bg-[#f6f7f4]">
      <form
        onSubmit={onUnlock}
        className="w-full max-w-sm rounded-2xl border border-[#e5e8e3] bg-white shadow-lg p-6 space-y-4"
      >
        <div className="flex items-center gap-2.5">
          <PaisaPilotLogo className="w-8 h-8" />
          <div>
            <h1 className="text-lg font-bold text-[#111814]">Unlock PaisaPilot</h1>
            <p className="text-[11px] text-emerald-700 font-medium">Your money. Your direction.</p>
          </div>
        </div>
        <p className="text-xs text-zinc-600">
          Enter your access PIN to view financial records and sync Gmail.
        </p>
        <input
          type="password"
          value={pin}
          onChange={(e) => onPinChange(e.target.value)}
          placeholder="Enter access PIN"
          className="w-full bg-[#f6f7f4] border border-[#e5e8e3] text-[#111814] rounded-lg px-3 py-2 text-sm"
          autoFocus
        />
        {pinError && <p className="text-xs text-red-600 font-medium">{pinError}</p>}
        <button
          type="submit"
          className="w-full min-h-[44px] bg-[#12372A] hover:bg-emerald-900 text-white text-sm font-medium py-2 rounded-lg transition"
        >
          Unlock
        </button>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="w-full text-xs text-zinc-500 hover:text-[#111814] py-1 transition"
          >
            ← Back to PaisaPilot
          </button>
        )}
      </form>
    </main>
  );
}
