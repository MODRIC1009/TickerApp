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
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
