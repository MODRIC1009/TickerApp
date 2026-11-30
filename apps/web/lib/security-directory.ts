import { GLOBAL_INSTRUMENTS, normalizeProviderInstrument } from "@tickerapp/market-data";
import type { Instrument } from "@tickerapp/shared";

type DirectoryRecord = { symbol: string; name: string; currency: string; exchange: string; mic_code?: string; country: string; type?: string };
type Directory = { instruments: Instrument[]; source: string; updatedAt: string; limitation?: string };
let cache: { expiresAt: number; data: Directory } | undefined;
let pending: Promise<Directory> | undefined;

export async function getSecurityDirectory(): Promise<Directory> {
  if (process.env.MARKET_DATA_PROVIDER !== "twelve-data") return { instruments: GLOBAL_INSTRUMENTS, source: "Demo catalog", updatedAt: new Date().toISOString(), limitation: "Demonstration coverage only." };
  if (cache && cache.expiresAt > Date.now()) return cache.data;
  if (pending) return pending;
  pending = (async () => {
    try {
      // The global response exceeds Next.js's 2 MB data-cache item limit.
      // Keep the normalized directory in the bounded single-entry process cache.
      const response = await fetch("https://api.twelvedata.com/stocks", { signal: AbortSignal.timeout(30_000), cache: "no-store" });
      if (!response.ok) throw new Error("Global directory is temporarily unavailable.");
      const payload = await response.json() as { data?: DirectoryRecord[] };
      if (!Array.isArray(payload.data) || !payload.data.length) throw new Error("Global directory returned no securities.");
      const instruments = payload.data.filter(row => typeof row.symbol === "string" && typeof row.name === "string" && typeof row.exchange === "string" && typeof row.currency === "string").map(row => {
        const instrument = normalizeProviderInstrument("twelve-data", { symbol: row.symbol, name: row.name, exchange: row.exchange, micCode: row.mic_code, currency: row.currency, countryCode: row.country, instrumentType: row.type });
        return { ...instrument, exchangeId: instrument.exchangeId === "unknown" ? row.exchange : instrument.exchangeId, symbol: `${row.symbol}:${row.mic_code || row.exchange}` };
      });
      const data = { instruments, source: "Twelve Data reference directory", updatedAt: new Date().toISOString() };
      cache = { expiresAt: Date.now() + 10_800_000, data };
      return data;
    } catch {
      const data = cache
        ? { ...cache.data, limitation: "Directory refresh failed; showing the previous directory." }
        : { instruments: GLOBAL_INSTRUMENTS, source: "Fallback catalog", updatedAt: new Date().toISOString(), limitation: "The full global directory is unavailable. Showing the built-in catalog." };
      cache = { expiresAt: Date.now() + 60_000, data };
      return data;
    } finally { pending = undefined; }
  })();
  return pending;
}
