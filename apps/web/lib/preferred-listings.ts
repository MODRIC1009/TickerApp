import { GLOBAL_EXCHANGES, GLOBAL_INSTRUMENTS } from "@tickerapp/market-data";
import type { Instrument } from "@tickerapp/shared";

// The reference feed has no universal issuer ID or primary-listing flag.
// Match issuer names conservatively; never merge companies on ticker alone.
export function issuerKey(name: string): string {
  return name.normalize("NFKC").toLowerCase()
    .replace(/^bmo\s+(?=.+\b(?:depositary|depository) receipt)/, "")
    .replace(/\s{2,}r$/, "")
    .replace(/^depositary receipt on\s+/, "")
    .replace(/\s+issued by\s+.*$/, "")
    .replace(/\b(?:canadian |american |brazilian )?(?:depositary|depository) receipts?\b(?:\s*\([^)]*\))?/g, "")
    .replace(/\b(?:sponsored|unsponsored|adr|cdr|bdr|cedear|cedar)\b/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ").trim()
    // Generic security labels are not issuer names. Keep explicit classes
    // (e.g. Class A) and preferred-share descriptions intact.
    .replace(/\s+(?:common stock|common shares|ordinary shares)$/, "").trim()
    .replace(/\s+(?:incorporated|inc|corporation|corp|limited|ltd|plc)$/, "").trim();
}

// Costco confirms COST on Nasdaq: https://investor.costco.com/stock-info/
const homeListings: Instrument[] = [...GLOBAL_INSTRUMENTS, { symbol: "COST", name: "Costco Wholesale Corporation", exchangeId: "nasdaq", countryCode: "US", currency: "USD", assetClass: "equity" }];
const exchanges = new Map(GLOBAL_EXCHANGES.map(item => [item.id, item]));
const ticker = (item: Instrument) => item.symbol.split(":")[0].toUpperCase();

export function isStockListing(item: Instrument): boolean {
  const type = item.metadata?.source?.securityType?.toLowerCase();
  return !type || ["common stock", "preferred stock", "reit", "depositary receipt", "american depositary receipt", "global depositary receipt", "limited partnership", "trust"].includes(type);
}

function shareKind(item: Instrument): string {
  if (item.metadata?.source?.securityType?.toLowerCase() === "preferred stock") return "preferred-stock";
  return item.assetClass === "adr" ? "equity" : item.assetClass;
}

export function listingReferenceCatalog(references: Instrument[] = []): Map<string, Instrument> {
  const grouped = new Map<string, Instrument[]>();
  for (const item of references) {
    const key = issuerKey(item.name);
    grouped.set(key, [...(grouped.get(key) ?? []), item]);
  }
  // A registration on two markets does not establish which is the primary.
  const catalog = new Map([...grouped].filter(([, items]) => new Set(items.map(item => `${item.exchangeId}:${ticker(item)}`)).size === 1).map(([key, items]) => [key, items[0]]));
  for (const item of homeListings) catalog.set(issuerKey(item.name), item);
  return catalog;
}

function preference(item: Instrument, catalog: Map<string, Instrument>): number {
  const home = catalog.get(issuerKey(item.name));
  let score = 0;
  if (home && item.exchangeId === home.exchangeId && item.currency === home.currency) score += 1000;
  if (home && ticker(item) === ticker(home)) score += 100;
  const exchange = exchanges.get(item.exchangeId);
  if (exchange) score += 20;
  if (exchange?.currency === item.currency) score += 10;
  if (["nasdaq", "nyse"].includes(item.exchangeId)) score += 10;
  if (item.assetClass === "adr" || /\b(?:depositary|adr|cdr|bdr|cedear)\b/i.test(item.name)) score -= 50;
  if (/otc|pink|iex|cboe/i.test(item.exchangeId)) score -= 30;
  return score;
}

export function selectPreferredListings(instruments: Instrument[], references: Instrument[] = []): Instrument[] {
  // Explicit home-market references override US registration (foreign ADRs
  // can also be registered with the SEC). Never infer identity from a ticker.
  const catalog = listingReferenceCatalog(references);
  const selected = new Map<string, Instrument>();
  for (const item of instruments) {
    if (!isStockListing(item)) continue;
    const issuer = issuerKey(item.name);
    // Opaque provider labels and derivatives are not identifiable company stocks.
    if (!issuer || (issuer === issuerKey(ticker(item)) && !/\b(?:common stock|common shares|ordinary shares)\b/i.test(item.name)) || /\b(?:warrants?|cw(?:\d+|\s+(?:call|put))|call\s+\d+|put\s+\d+|(?:senior\s+)?notes?\s+(?:due|\d)|(?:corp(?:orate)?|perpetual|convertible)\s+bonds?)\b|\d(?:\.\d+)?%.*\b20\d{2}\b/i.test(item.name)) continue;
    const kind = shareKind(item);
    // Names alone are not issuer IDs. Only collapse unknown issuers when the
    // feed supplies a stable identifier; otherwise preserve distinct listings.
    const identifier = item.identifiers?.isin || item.identifiers?.figi;
    const key = identifier ? `${kind}:id:${identifier}` : catalog.has(issuer) && kind !== "preferred-stock"
      ? `${kind}:catalog:${issuer}`
      : `${kind}:listing:${item.countryCode}:${item.exchangeId}:${item.symbol}`;
    const previous = selected.get(key);
    if (!previous || preference(item, catalog) > preference(previous, catalog) ||
      (preference(item, catalog) === preference(previous, catalog) && item.symbol.localeCompare(previous.symbol) < 0)) selected.set(key, item);
  }
  return [...selected.values()].sort((a, b) => a.symbol.localeCompare(b.symbol));
}

export function preferredListingAliases(instruments: Instrument[], preferred: Instrument[]): Record<string, string> {
  const groups = new Map<string, Instrument[]>();
  for (const item of preferred) {
    const key = issuerKey(item.name);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  const aliases: Record<string, string> = {};
  for (const item of instruments) {
    const matches = groups.get(issuerKey(item.name));
    if (matches?.length !== 1) continue;
    const target = matches[0];
    if (!isStockListing(item) || shareKind(item) !== shareKind(target)) continue;
    // Conflicting stable identities must never be redirected into each other.
    if (item.identifiers?.isin && target.identifiers?.isin && item.identifiers.isin !== target.identifiers.isin) continue;
    if (item.assetClass !== target.assetClass && ![item.assetClass, target.assetClass].every(kind => kind === "equity" || kind === "adr")) continue;
    if (item.symbol.toUpperCase() !== target.symbol.toUpperCase()) aliases[item.symbol.toUpperCase()] = target.symbol;
  }
  return aliases;
}

export function searchPreferredListings(instruments: Instrument[], query: string): Instrument[] {
  const term = query.trim().toLowerCase();
  if (!term) return instruments;
  const exact = instruments.filter(item => ticker(item).toLowerCase() === term);
  if (exact.length) return exact;
  const company = instruments.filter(item => issuerKey(item.name) === issuerKey(term));
  if (company.length) return company;
  return instruments.filter(item => item.symbol.toLowerCase().includes(term) || item.name.toLowerCase().includes(term));
}
