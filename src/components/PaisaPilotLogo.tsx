import React from "react";

export function PaisaPilotLogo({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="PaisaPilot Logo"
    >
      <rect width="36" height="36" rx="10" fill="#10B981" fillOpacity="0.15" />
      <rect x="0.5" y="0.5" width="35" height="35" rx="9.5" stroke="#10B981" strokeOpacity="0.4" />
      <path
        d="M11 25L25 11M25 11H16M25 11V20"
        stroke="#10B981"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="13" cy="13" r="2.5" fill="#34D399" />
    </svg>
  );
}
