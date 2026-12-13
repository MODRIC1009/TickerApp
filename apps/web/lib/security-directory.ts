import { GLOBAL_INSTRUMENTS, normalizeProviderInstrument } from "@tickerapp/market-data";
import type { Instrument } from "@tickerapp/shared";
import { preferredListingAliases, selectPreferredListings } from "./preferred-listings";
import { getListingReferences } from "./listing-references";

type DirectoryRecord = { symbol: string; name: string; currency: string; exchange: string; mic_code?: string; country: string; type?: string };
type Directory = { instruments: Instrument[]; aliases?: Record<string, string>; source: string; updatedAt: string; limitation?: string };
type DirectoryState = { cache?: { expiresAt: number; data: Directory }; pending?: Promise<Directory> };
// Next can bundle API handlers separately. Share the large reference response
// across those handlers and development reloads within this server process.
const globalDirectory = globalThis as typeof globalThis & { tickerPreferredDirectoryV1?: DirectoryState };
const state = globalDirectory.tickerPreferredDirectoryV1 ??= {};

export async function getSecurityDirectory(): Promise<Directory> {
  const publicDemo = process.env.PUBLIC_DEMO_MODE === "1";
  const worldwideDirectory = process.env.SECURITY_DIRECTORY_PROVIDER === "twelve-data";
  if (publicDemo && !worldwideDirectory) return { instruments: GLOBAL_INSTRUMENTS.filter(item => ["AAPL", "NVDA", "MSFT", "RELIANCE"].includes(item.symbol)), source: "Sample security catalog", updatedAt: new Date().toISOString(), limitation: "Public demo: four sample securities. Prices and analysis are illustrative, not live market data." };
  if (!worldwideDirectory && process.env.MARKET_DATA_PROVIDER !== "twelve-data") return { instruments: GLOBAL_INSTRUMENTS, source: "Demo catalog", updatedAt: new Date().toISOString(), limitation: "Demonstration coverage only." };
  if (state.cache && state.cache.expiresAt > Date.now()) return state.cache.data;
  if (state.pending) return state.pending;
  state.pending = (async () => {
    try {
      // The global response exceeds Next.js's 2 MB data-cache item limit.
      // Keep the normalized directory in the bounded single-entry process cache.
      // The full worldwide catalog can take over 30 seconds to download.
      // Allow the cold load to finish; concurrent searches share this request
      // and subsequent requests use the existing three-hour process cache.
      const response = await fetch("https://api.twelvedata.com/stocks", { signal: AbortSignal.timeout(90_000), cache: "no-store" });
      if (!response.ok) throw new Error("Global directory is temporarily unavailable.");
      const payload = await response.json() as { data?: DirectoryRecord[] };
      if (!Array.isArray(payload.data) || !payload.data.length) throw new Error("Global directory returned no securities.");
      const instruments = payload.data.filter(row => row && [row.symbol, row.name, row.exchange, row.currency].every(value => typeof value === "string" && value.trim())).map(row => {
        const instrument = normalizeProviderInstrument("twelve-data", { symbol: row.symbol, name: row.name, exchange: row.exchange, micCode: row.mic_code, currency: row.currency, countryCode: row.country, instrumentType: row.type });
        return { ...instrument, exchangeId: instrument.exchangeId === "unknown" ? row.exchange : instrument.exchangeId, symbol: `${row.symbol}:${row.mic_code || row.exchange}` };
      });
      const selected = selectPreferredListings(instruments, await getListingReferences(instruments));
      // Preserve the four existing sample links only on their exact home venue.
      // Other directory listings gain metadata, never synthetic quote coverage.
      const preferred = publicDemo ? selected.map(item => {
        const sample = GLOBAL_INSTRUMENTS.find(candidate => ["AAPL", "NVDA", "MSFT", "RELIANCE"].includes(candidate.symbol)
          && candidate.symbol === item.symbol.split(":")[0] && candidate.exchangeId === item.exchangeId && candidate.currency === item.currency);
        return sample ? { ...item, symbol: sample.symbol } : item;
      }) : selected;
      const data = { instruments: preferred, aliases: preferredListingAliases(instruments, preferred), source: "Twelve Data · preferred listings", updatedAt: new Date().toISOString() };
      state.cache = { expiresAt: Date.now() + 10_800_000, data };
      return data;
    } catch {
      const data = state.cache
        ? { ...state.cache.data, limitation: "Directory refresh failed; showing the previous directory." }
        : { instruments: GLOBAL_INSTRUMENTS, source: "Fallback catalog", updatedAt: new Date().toISOString(), limitation: "The full global directory is unavailable. Showing the built-in catalog." };
      state.cache = { expiresAt: Date.now() + 60_000, data };
      return data;
    } finally { state.pending = undefined; }
  })();
  return state.pending;
}
