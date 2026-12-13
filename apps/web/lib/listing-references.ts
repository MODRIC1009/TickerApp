import type { Instrument } from "@tickerapp/shared";
import { issuerKey } from "./preferred-listings";

export const LISTING_REFERENCE_SOURCES = {
  sec: "https://www.sec.gov/files/company_tickers_exchange.json",
  nse: "https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv",
  asx: "https://www.asx.com.au/asx/research/ASXListedCompanies.csv",
};

export function parseListingCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const character = text[i];
    if (character === '"') {
      if (quoted && text[i + 1] === '"') { field += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && (character === "," || character === "\n")) {
      row.push(field.trim()); field = "";
      if (character === "\n") { rows.push(row); row = []; }
    } else field += character;
  }
  if (quoted) return [];
  if (field || row.length) { row.push(field.trim()); rows.push(row); }
  return rows;
}

export function matchExchangeRegister(instruments: Instrument[], csv: string, exchangeId: string, tickerHeader: string, nameHeader: string): Instrument[] {
  const rows = parseListingCsv(csv);
  const headerIndex = rows.findIndex(row => row.includes(tickerHeader) && row.includes(nameHeader));
  if (headerIndex < 0) return [];
  const tickerIndex = rows[headerIndex].indexOf(tickerHeader), nameIndex = rows[headerIndex].indexOf(nameHeader);
  const registered = new Map(rows.slice(headerIndex + 1).filter(row => row[tickerIndex] && row[nameIndex]).map(row => [row[tickerIndex].toUpperCase(), issuerKey(row[nameIndex])]));
  return instruments.filter(item => item.exchangeId === exchangeId && item.assetClass === "equity"
    && (!item.metadata?.source?.securityType || item.metadata.source.securityType === "Common Stock")
    && registered.get(item.symbol.split(":")[0].toUpperCase()) === issuerKey(item.name));
}

/** Public registration reference, not a price feed or worldwide primary flag. */
export async function getListingReferences(instruments: Instrument[]): Promise<Instrument[]> {
  if (process.env.PUBLIC_DEMO_MODE === "1" && process.env.SECURITY_DIRECTORY_PROVIDER !== "twelve-data") return [];
  const results = await Promise.allSettled([
    getSecReferences(instruments),
    getExchangeReferences(instruments, "nse", "SYMBOL", "NAME OF COMPANY"),
    getExchangeReferences(instruments, "asx", "ASX code", "Company name"),
  ]);
  return results.flatMap(result => result.status === "fulfilled" ? result.value : []);
}

async function getExchangeReferences(instruments: Instrument[], exchangeId: "nse" | "asx", tickerHeader: string, nameHeader: string): Promise<Instrument[]> {
  if (!instruments.some(item => item.exchangeId === exchangeId)) return [];
  const response = await fetch(LISTING_REFERENCE_SOURCES[exchangeId], { signal: AbortSignal.timeout(10_000), cache: "no-store" });
  if (!response.ok) return [];
  return matchExchangeRegister(instruments, await response.text(), exchangeId, tickerHeader, nameHeader);
}

async function getSecReferences(instruments: Instrument[]): Promise<Instrument[]> {
  const userAgent = process.env.SEC_USER_AGENT?.trim();
  if (!userAgent) return [];
  try {
    const response = await fetch(LISTING_REFERENCE_SOURCES.sec, {
      headers: { "User-Agent": userAgent }, signal: AbortSignal.timeout(10_000), cache: "no-store",
    });
    if (!response.ok) return [];
    const payload = await response.json() as { fields?: string[]; data?: unknown[][] };
    if (!Array.isArray(payload.fields) || !Array.isArray(payload.data)) return [];
    const tickerIndex = payload.fields.indexOf("ticker"), exchangeIndex = payload.fields.indexOf("exchange");
    if (tickerIndex < 0 || exchangeIndex < 0) return [];
    const registrations = payload.data.flatMap(row => {
      const ticker = row[tickerIndex], exchange = row[exchangeIndex];
      return typeof ticker === "string" && typeof exchange === "string" ? [{ ticker, exchange }] : [];
    });
    const keys = new Set(registrations.map(row => `${row.ticker.toUpperCase()}:${row.exchange.toLowerCase()}`));
    const candidates = instruments.filter(item => item.countryCode === "US" && item.currency === "USD"
      && ["nasdaq", "nyse"].includes(item.exchangeId) && item.assetClass === "equity"
      && (!item.metadata?.source?.securityType || item.metadata.source.securityType === "Common Stock")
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
