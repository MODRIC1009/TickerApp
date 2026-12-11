import { validateHoldings, type HoldingAnalysis, type PortfolioRiskGroup } from "@/lib/private-portfolio";
import { calculatePortfolioRisk, type PortfolioRiskAsset } from "@tickerapp/analytics";
import { getMarketDataService } from "@/lib/market-data";
import { getRiskAnalysis, getHistoryDates } from "@/lib/risk-service";
import { guardClient, guardCapacity } from "@/lib/request-guard";
import { BodyLimitError, readBoundedJson } from "@/lib/bounded-json";
import { convertPortfolioValue } from "@/lib/portfolio-fx";

export async function POST(request: Request) {
  const ingress = await guardClient(request, "portfolio-analysis", 5);
  if (ingress) return ingress;
  let holdings;
  let reportingCurrency: string | undefined;
  try {
    const body = await readBoundedJson(request, 16_384);
    if (!body || typeof body !== "object" || !("holdings" in body)) throw new Error("Portfolio holdings are required.");
    holdings = validateHoldings(body.holdings);
    if ("reportingCurrency" in body && body.reportingCurrency !== undefined) {
      if (typeof body.reportingCurrency !== "string" || !/^[A-Z]{3}$/.test(body.reportingCurrency)) throw new Error("Reporting currency must be a three-letter currency code.");
      reportingCurrency = body.reportingCurrency;
    }
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Invalid portfolio." }, { status: error instanceof BodyLimitError ? 413 : 400 });
  }
  const capacity = await guardCapacity("portfolio-analysis", 10);
  if (capacity) return capacity;
  const service = getMarketDataService();
  const results: HoldingAnalysis[] = [];
  const histories = new Map<string, PortfolioRiskAsset[]>();
  const dates = getHistoryDates();
  // Sequential holdings prevent a portfolio from flooding the provider.
  // Quote/history requests within one analysis still run concurrently.
  for (const holding of holdings) {
    const result: HoldingAnalysis = { ...holding, name: holding.symbol, currency: "", price: null, marketValue: null, pnl: null, quoteTimestamp: null, riskScore: null, riskGroup: null, riskConfidence: null, error: null };
    try {
      const instrument = await service.getInstrument(holding.symbol);
      if (!instrument) throw new Error("Security could not be found.");
      result.name = instrument.name;
      result.currency = instrument.currency;
      const quote = await service.getQuote(holding.symbol);
      if (!quote) throw new Error("Market quote is unavailable.");
      result.price = quote.price;
      result.marketValue = quote.price * holding.quantity;
      result.pnl = (quote.price - holding.averageCost) * holding.quantity;
      result.quoteTimestamp = quote.timestamp;
      try {
        const { result: risk } = await getRiskAnalysis(holding.symbol);
        result.riskScore = risk.score;
        result.riskGroup = risk.group;
        result.riskConfidence = risk.confidence;
        const prices = await service.getHistoricalPrices({ symbol: holding.symbol, interval: "1d", ...dates });
        const group = histories.get(instrument.currency) ?? [];
        group.push({ symbol: holding.symbol, marketValue: result.marketValue, prices });
        histories.set(instrument.currency, group);
      } catch (error) {
        result.error = error instanceof Error ? error.message : "Risk analysis unavailable.";
      }
    } catch (error) {
      result.error = error instanceof Error ? error.message : "Holding analysis unavailable.";
    }
    results.push(result);
  }
  const portfolioRisk: PortfolioRiskGroup[] = [...new Set(results.map(item => item.currency).filter(Boolean))].map(currency => {
    try {
      const group = histories.get(currency) ?? [];
      if (results.some(item => !item.currency) || group.length !== results.filter(item => item.currency === currency).length) throw new Error("Full quote and history coverage is required; no partial holdings are silently excluded.");
      return { currency, result: calculatePortfolioRisk(group), error: null };
    } catch (error) { return { currency, result: null, error: error instanceof Error ? error.message : "Portfolio risk unavailable." }; }
  });
  const convertedValuation = reportingCurrency ? await convertPortfolioValue(results, reportingCurrency) : null;
  return Response.json({ holdings: results, portfolioRisk, convertedValuation, analyzedAt: new Date().toISOString(), provider: service.getProviderStatus() }, { headers: { "Cache-Control": "private, no-store" } });
}
