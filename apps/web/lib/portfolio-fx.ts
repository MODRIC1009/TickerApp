import type { HoldingAnalysis } from "./private-portfolio";

export type ConvertedValuation = {
  currency: string; marketValue: number | null; error: string | null;
  rates: { symbol: string; from: string; rate: number; quoteDate: string; rateDate: string }[];
};
type Rate = { date: string; rate: number };
const cache = new Map<string, { expires: number; promise: Promise<Rate> }>();
const day = 86_400_000;

async function referenceRate(from: string, to: string, date: string): Promise<Rate> {
  if (from === to) return { date, rate: 1 };
  const key = `${from}:${to}:${date}`;
  const existing = cache.get(key);
  if (existing && existing.expires > Date.now()) return existing.promise;
  const promise = (async () => {
    const response = await fetch(`https://api.frankfurter.dev/v2/providers/ecb/rate/${from}/${to}?date=${date}`, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error("Reference FX data is unavailable for this currency or date.");
    const data = await response.json();
    const age = Date.parse(date) - Date.parse(data.date);
    if (data.base !== from || data.quote !== to || !/^\d{4}-\d{2}-\d{2}$/.test(data.date) || !Number.isFinite(age) || age < 0 || age > 7 * day || typeof data.rate !== "number" || !Number.isFinite(data.rate) || data.rate <= 0) throw new Error("Reference FX data failed identity, date, or rate validation.");
    return { date: data.date as string, rate: data.rate as number };
  })();
  if (cache.size >= 256) cache.delete(cache.keys().next().value!);
  cache.set(key, { expires: Date.now() + 3_600_000, promise });
  try { return await promise; } catch (error) { cache.delete(key); throw error; }
}

/** Indicative valuation only; does not claim FX-adjusted P&L or portfolio risk. */
export async function convertPortfolioValue(holdings: HoldingAnalysis[], currency: string): Promise<ConvertedValuation> {
  const result: ConvertedValuation = { currency, marketValue: null, rates: [], error: null };
  try {
    if (!/^[A-Z]{3}$/.test(currency) || !holdings.length) throw new Error("A reporting currency and holdings are required.");
    let total = 0;
    for (const holding of holdings) {
      if (!/^[A-Z]{3}$/.test(holding.currency) || holding.marketValue === null || !Number.isFinite(holding.marketValue) || holding.marketValue < 0 || !holding.quoteTimestamp || !Number.isFinite(Date.parse(holding.quoteTimestamp))) throw new Error("All holdings require dated prices and currencies; partial totals are not shown.");
      const quoteDate = new Date(holding.quoteTimestamp).toISOString().slice(0, 10);
      if (Date.parse(quoteDate) > Date.now()) throw new Error("Future-dated prices cannot be converted.");
      const rate = await referenceRate(holding.currency, currency, quoteDate);
      total += holding.marketValue * rate.rate;
      if (!Number.isFinite(total)) throw new Error("Converted portfolio value is too large.");
      result.rates.push({ symbol: holding.symbol, from: holding.currency, rate: rate.rate, quoteDate, rateDate: rate.date });
    }
    result.marketValue = total;
  } catch (error) {
    result.error = error instanceof Error && error.name !== "TimeoutError" ? error.message : "Reference FX service timed out. Original-currency values remain available.";
  }
  return result;
}
