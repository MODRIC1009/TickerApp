import { validateHoldings, type HoldingAnalysis } from "@/lib/private-portfolio";
import { getMarketDataService } from "@/lib/market-data";
import { getRiskAnalysis } from "@/lib/risk-service";
import { consumeRequestBudget } from "@/lib/request-budget";
import { BodyLimitError, readBoundedJson } from "@/lib/bounded-json";

export async function POST(request: Request) {
  if (!consumeRequestBudget("portfolio-analysis", 10)) return Response.json({ error: "Portfolio analysis is busy. Please retry in a minute." }, { status: 429, headers: { "Retry-After": "60" } });
  let holdings;
  try {
    const body = await readBoundedJson(request, 16_384);
    if (!body || typeof body !== "object" || !("holdings" in body)) throw new Error("Portfolio holdings are required.");
    holdings = validateHoldings(body.holdings);
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Invalid portfolio." }, { status: error instanceof BodyLimitError ? 413 : 400 });
  }
  const service = getMarketDataService();
  const results: HoldingAnalysis[] = [];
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
      } catch (error) {
        result.error = error instanceof Error ? error.message : "Risk analysis unavailable.";
      }
    } catch (error) {
      result.error = error instanceof Error ? error.message : "Holding analysis unavailable.";
    }
    results.push(result);
  }
  return Response.json({ holdings: results, analyzedAt: new Date().toISOString(), provider: service.getProviderStatus() }, { headers: { "Cache-Control": "private, no-store" } });
}
