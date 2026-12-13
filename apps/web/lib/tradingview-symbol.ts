import type { Instrument } from "@tickerapp/shared";

// TradingView uses exchange:ticker, while the directory uses ticker:MIC.
// Unknown venues must not silently become Nasdaq listings.
const exchanges: Record<string, string> = {
  nasdaq: "NASDAQ", nyse: "NYSE", tsx: "TSX", lse: "LSE",
  xetra: "XETR", "euronext-paris": "EURONEXT", "euronext-amsterdam": "EURONEXT",
  six: "SIX", nse: "NSE", bse: "BSE", jpx: "TSE", hkex: "HKEX",
  sse: "SSE", szse: "SZSE", krx: "KRX", twse: "TWSE", sgx: "SGX",
  asx: "ASX", b3: "BMFBOVESPA", bmv: "BMV", jse: "JSE",
};

export function tradingViewSymbol(instrument: Pick<Instrument, "symbol" | "exchangeId">): string | null {
  const venue = instrument.exchangeId.toLowerCase();
  const exchange = Object.hasOwn(exchanges, venue) ? exchanges[venue] : undefined;
  const parts = instrument.symbol.trim().split(":");
  const ticker = parts[0].toUpperCase();
  if (!exchange || parts.length > 2 || !/^[A-Z0-9][A-Z0-9._-]*$/.test(ticker)) return null;
  return `${exchange}:${ticker}`;
}
