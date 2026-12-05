export type SavedHolding = { symbol: string; quantity: number; averageCost: number };
export type PortfolioRiskGroup = { currency: string; result: import("@tickerapp/analytics").PortfolioRiskResult | null; error: string | null };
export const PORTFOLIO_STORAGE_KEY = "tickerapp.portfolio.v1";

export function validateHoldings(value: unknown): SavedHolding[] {
  if (!Array.isArray(value) || value.length > 30) throw new Error("A portfolio must contain at most 30 holdings.");
  const seen = new Set<string>();
  return value.map(item => {
    if (!item || typeof item !== "object") throw new Error("Invalid holding.");
    const { symbol, quantity, averageCost } = item;
    if (typeof symbol !== "string" || !/^[A-Za-z0-9.^:_-]{1,64}$/.test(symbol.trim())) throw new Error("Enter a valid ticker symbol.");
    if (typeof quantity !== "number" || !Number.isFinite(quantity) || quantity <= 0 || quantity > 1e12) throw new Error("Quantity must be a positive number.");
    if (typeof averageCost !== "number" || !Number.isFinite(averageCost) || averageCost < 0 || averageCost > 1e12) throw new Error("Average cost must be a non-negative number.");
    const supplied = symbol.trim().toUpperCase();
    const primaryAliases: Record<string, string> = { "AAPL:XNGS": "AAPL", "NVDA:XNGS": "NVDA", "MSFT:XNGS": "MSFT" };
    const normalized = primaryAliases[supplied] ?? supplied;
    if (seen.has(normalized)) throw new Error("Each ticker can appear only once. Remove the existing holding to replace it.");
    seen.add(normalized);
    return { symbol: normalized, quantity, averageCost };
  });
}

export type HoldingAnalysis = SavedHolding & {
  name: string;
  currency: string;
  price: number | null;
  marketValue: number | null;
  pnl: number | null;
  quoteTimestamp: string | null;
  riskScore: number | null;
  riskGroup: string | null;
  riskConfidence: number | null;
  error: string | null;
};
