import { GLOBAL_EXCHANGES, GLOBAL_INSTRUMENTS } from "@tickerapp/market-data";
import type { Instrument } from "@tickerapp/shared";

// The reference feed has no universal issuer ID or primary-listing flag.
// Match issuer names conservatively; never merge companies on ticker alone.
export function issuerKey(name: string): string {
  return name.normalize("NFKC").toLowerCase()
    .replace(/^depositary receipt on\s+/, "")
    .replace(/\s+issued by\s+.*$/, "")
    .replace(/\b(?:canadian |american |brazilian )?depositary receipts?\b/g, "")
    .replace(/\b(?:adr|cdr|bdr|cedear)\b/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ").trim()
    .replace(/\s+(?:incorporated|inc|corporation|corp|limited|ltd|plc)$/, "").trim();
}

const catalog = new Map(GLOBAL_INSTRUMENTS.map(item => [issuerKey(item.name), item]));
const exchanges = new Map(GLOBAL_EXCHANGES.map(item => [item.id, item]));
const ticker = (item: Instrument) => item.symbol.split(":")[0].toUpperCase();

function preference(item: Instrument): number {
  const home = catalog.get(issuerKey(item.name));
  let score = 0;
  if (home && item.exchangeId === home.exchangeId && item.currency === home.currency) score += 1000;
  if (home && ticker(item) === home.symbol) score += 100;
  const exchange = exchanges.get(item.exchangeId);
  if (exchange) score += 20;
  if (exchange?.currency === item.currency) score += 10;
  if (["nasdaq", "nyse"].includes(item.exchangeId)) score += 10;
  if (item.assetClass === "adr" || /\b(?:depositary|adr|cdr|bdr|cedear)\b/i.test(item.name)) score -= 50;
  if (/otc|pink|iex|cboe/i.test(item.exchangeId)) score -= 30;
  return score;
}

export function selectPreferredListings(instruments: Instrument[]): Instrument[] {
  const selected = new Map<string, Instrument>();
  for (const item of instruments) {
    const issuer = issuerKey(item.name);
    // Opaque provider labels and derivatives are not identifiable company stocks.
    if (!issuer || issuer === issuerKey(ticker(item)) || /\b(?:warrants?|call\s+\d+|put\s+\d+)\b/i.test(item.name)) continue;
    const kind = item.assetClass === "adr" ? "equity" : item.assetClass;
    // Names alone are not issuer IDs. Only collapse unknown issuers when the
    // feed supplies a stable identifier; otherwise preserve distinct listings.
    const identifier = item.identifiers?.isin || item.identifiers?.figi;
    const key = identifier ? `${kind}:id:${identifier}` : catalog.has(issuer)
      ? `${kind}:catalog:${issuer}`
      : `${kind}:listing:${item.countryCode}:${item.exchangeId}:${item.symbol}`;
    const previous = selected.get(key);
    if (!previous || preference(item) > preference(previous) ||
      (preference(item) === preference(previous) && item.symbol.localeCompare(previous.symbol) < 0)) selected.set(key, item);
  }
  return [...selected.values()].sort((a, b) => a.symbol.localeCompare(b.symbol));
}

export function searchPreferredListings(instruments: Instrument[], query: string): Instrument[] {
  const term = query.trim().toLowerCase();
  if (!term) return instruments;
  const exact = instruments.filter(item => ticker(item).toLowerCase() === term);
  if (exact.length) return exact;
  return instruments.filter(item => item.symbol.toLowerCase().includes(term) || item.name.toLowerCase().includes(term));
}
