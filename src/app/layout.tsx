import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PaisaPilot — Your money. Your direction.",
  description:
    "Make 2027 the year you own your money. Catches nested & forwarded email transactions across PKR, USD, EUR, and AED with zero bank logins.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Commissioner:wght@400;500;600&family=STIX+Two+Text:wght@600&family=Source+Code+Pro:wght@500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        suppressHydrationWarning
        className="antialiased min-h-screen bg-[#f6f7f4] text-[#111814] font-[family-name:var(--font-sans)]"
      >
        {children}
        <Analytics />
      </body>
    </html>
  );
}
