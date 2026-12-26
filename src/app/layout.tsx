import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PaisaPilot — Your money. Your direction.",
  description: "Smart personal finance management.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        suppressHydrationWarning
        className="antialiased min-h-screen bg-[#f6f7f4] text-[#111814]"
      >
        {children}
      </body>
    </html>
  );
}
