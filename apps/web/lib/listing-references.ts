import type { Instrument } from "@tickerapp/shared";
import { issuerKey } from "./preferred-listings";

type SecListing = { ticker: string; exchange: string };

/** Public registration reference, not a price feed or worldwide primary flag. */
export async function getListingReferences(instruments: Instrument[]): Promise<Instrument[]> {
  const userAgent = process.env.SEC_USER_AGENT?.trim();
  if (!userAgent || process.env.PUBLIC_DEMO_MODE === "1") return [];
  try {
    const response = await fetch("https://www.sec.gov/files/company_tickers_exchange.json", {
      headers: { "User-Agent": userAgent }, signal: AbortSignal.timeout(10_000), cache: "no-store",
    });
    if (!response.ok) return [];
    const payload = await response.json() as { fields?: string[]; data?: unknown[][] };
    if (!Array.isArray(payload.fields) || !Array.isArray(payload.data)) return [];
    const tickerIndex = payload.fields.indexOf("ticker"), exchangeIndex = payload.fields.indexOf("exchange");
    if (tickerIndex < 0 || exchangeIndex < 0) return [];
    const registrations: SecListing[] = payload.data.flatMap(row => {
      const ticker = row[tickerIndex], exchange = row[exchangeIndex];
      return typeof ticker === "string" && typeof exchange === "string" ? [{ ticker, exchange }] : [];
    });
    const keys = new Set(registrations.map(row => `${row.ticker.toUpperCase()}:${row.exchange.toLowerCase()}`));
    const candidates = instruments.filter(item => item.countryCode === "US" && item.currency === "USD"
      && ["nasdaq", "nyse"].includes(item.exchangeId) && item.assetClass === "equity"
      && !/\b(?:adr|depositary|depository|preferred|warrant|unit)\b/i.test(item.name)
      && keys.has(`${item.symbol.split(":")[0].toUpperCase()}:${item.exchangeId}`));
    const symbols = new Map<string, Set<string>>();
    for (const item of candidates) {
      const key = issuerKey(item.name);
      const group = symbols.get(key) ?? new Set<string>();
      group.add(item.symbol.split(":")[0]);
      symbols.set(key, group);
    }
    return candidates.filter(item => symbols.get(issuerKey(item.name))?.size === 1);
  } catch {
    // Retain the explicit home-market catalog if the reference is unavailable.
    return [];
  }
}
