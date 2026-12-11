import type { Metadata, Viewport } from "next";
import { connection } from "next/server";

import "./globals.css";

import { AppShell } from "@/components/layout/app-shell";

export const metadata: Metadata = {
  title: {
    default: "TickerApp — Global Equity Intelligence",
    template: "%s — TickerApp",
  },
  description:
    "Educational equity research with real AI, sample market analytics, historical risk tools and browser-local portfolios.",
  applicationName: "TickerApp",
  keywords: [
    "equity intelligence",
    "stock analytics",
    "market intelligence",
    "quantitative risk",
    "portfolio analytics",
    "AI research",
    "global markets",
  ],
  authors: [
    {
      name: "TickerApp",
    },
  ],
  creator: "TickerApp",
  publisher: "TickerApp",
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#07090d",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await connection();
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        {process.env.PUBLIC_DEMO_MODE === "1" && <div role="note" className="border-b border-amber-400/30 bg-amber-950 px-4 py-3 text-center text-sm text-amber-100"><strong>Public demonstration</strong> — TickerApp quotes, risk and portfolios use sample data; {process.env.AI_PROVIDER === "groq" ? "AI research is educational; live equity prices are not supplied." : "research uses templates."} <a href="/charts" className="underline">TradingView market charts</a> show separate provider-supplied data with exchange-specific delays.</div>}
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
