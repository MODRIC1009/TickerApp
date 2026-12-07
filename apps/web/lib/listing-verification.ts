import { consumeRequestBudget } from "./request-budget";
import { sharedMarketStorage, sharedStoreConfig } from "./shared-store";

export type ListingQuery = { ticker: string; mic: string; currency: string };
export type ListingMatch = { figi: string; shareClassFIGI: string | null; compositeFIGI: string | null; ticker: string; name: string; exchangeCode: string; securityType: string };
export type ListingVerification = { query: ListingQuery; status: "matched" | "ambiguous" | "not-found"; matches: ListingMatch[]; checkedAt: string; source: "OpenFIGI"; primaryListing: "not-established" };
const cache = new Map<string, { expiresAt: number; pending: Promise<ListingVerification> }>();

export function validateListingQuery(value: unknown): ListingQuery {
  if (!value || typeof value !== "object") throw new Error("Ticker, MIC and currency are required.");
  const input = value as Record<string, unknown>;
  const ticker = typeof input.ticker === "string" ? input.ticker.trim().toUpperCase() : "";
  const mic = typeof input.mic === "string" ? input.mic.trim().toUpperCase() : "";
  const currency = typeof input.currency === "string" ? input.currency.trim().toUpperCase() : "";
  if (!/^[A-Z0-9][A-Z0-9 .^/_-]{0,31}$/.test(ticker) || !/^[A-Z0-9]{4}$/.test(mic) || !/^[A-Z]{3}$/.test(currency)) throw new Error("Use a ticker, a four-character exchange MIC, and a three-letter currency code.");
  return { ticker, mic, currency };
}

export function parseListingResponse(raw: unknown, query: ListingQuery): ListingVerification {
  if (!Array.isArray(raw) || raw.length !== 1 || !raw[0] || typeof raw[0] !== "object") throw new Error("Invalid OpenFIGI response.");
  const item = raw[0];
  if (item.error) throw new Error("OpenFIGI could not process this listing query.");
  if (!Array.isArray(item.data) && !item.warning) throw new Error("Invalid OpenFIGI mapping result.");
  if (item.data?.length > 100) throw new Error("Too many listing matches; refine the exchange and currency.");
  const figi = (v: unknown): v is string => typeof v === "string" && /^BBG[A-Z0-9]{9}$/.test(v);
  const matches: ListingMatch[] = [];
  for (const row of item.data ?? []) {
    if (!row || !figi(row.figi) || typeof row.ticker !== "string" || row.ticker.toUpperCase() !== query.ticker || row.marketSector !== "Equity" || typeof row.name !== "string" || !row.name.trim() || typeof row.exchCode !== "string") throw new Error("OpenFIGI returned an inconsistent listing identity.");
    if (matches.some(match => match.figi === row.figi)) continue;
    matches.push({ figi: row.figi, shareClassFIGI: figi(row.shareClassFIGI) ? row.shareClassFIGI : null, compositeFIGI: figi(row.compositeFIGI) ? row.compositeFIGI : null, ticker: row.ticker, name: row.name, exchangeCode: row.exchCode, securityType: typeof row.securityType === "string" ? row.securityType : "Unavailable" });
  }
  return { query, matches, status: matches.length === 1 ? "matched" : matches.length ? "ambiguous" : "not-found", source: "OpenFIGI", checkedAt: new Date().toISOString(), primaryListing: "not-established" };
}

export async function verifyListing(query: ListingQuery): Promise<ListingVerification> {
  const key = JSON.stringify(query);
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.pending;
  const pending = (async () => {
    const storage = sharedStoreConfig() ? sharedMarketStorage("openfigi-v1") : null;
    const saved = await storage?.get(key).catch(() => undefined);
    // Persist the raw provider response, then validate it again on every read.
    if (saved && saved.expiresAt > Date.now()) return { ...parseListingResponse(saved.value, query), checkedAt: new Date(saved.expiresAt - 86_400_000).toISOString() };
    if (!await consumeRequestBudget("openfigi-mapping", 8)) throw new Error("Identity verification is busy. Retry in one minute.");
    const response = await fetch("https://api.openfigi.com/v3/mapping", {
      method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store", redirect: "error",
      body: JSON.stringify([{ idType: "TICKER", idValue: query.ticker, micCode: query.mic, currency: query.currency, marketSecDes: "Equity" }]), signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(response.status === 429 ? "OpenFIGI quota reached. Retry later." : "OpenFIGI is unavailable.");
    const raw: unknown = await response.json();
    const result = parseListingResponse(raw, query);
    await storage?.set(key, { value: raw, expiresAt: Date.now() + 86_400_000 }).catch(() => undefined);
    return result;
  })().catch(error => { cache.delete(key); throw error; });
  if (cache.size >= 256) cache.delete(cache.keys().next().value!);
  cache.set(key, { pending, expiresAt: Date.now() + 86_400_000 });
  return pending;
}
