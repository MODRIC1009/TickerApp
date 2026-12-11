import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";
const fixture = vi.hoisted(() => ({ failSymbol: "" }));
vi.mock("@/lib/request-guard", () => ({ guardClient: () => null, guardCapacity: () => null }));
vi.mock("@/lib/risk-service", () => ({ getHistoryDates: () => ({ startDate: "2026-01-01", endDate: "2026-01-25" }), getRiskAnalysis: async () => ({ result: { score: 40, group: "Moderate", confidence: 80 } }) }));
vi.mock("@/lib/market-data", () => ({ getMarketDataService: () => ({
  getInstrument: async (symbol: string) => ({ name: symbol, currency: symbol === "RELIANCE" ? "INR" : "USD" }),
  getQuote: async () => ({ price: 100, timestamp: "2026-01-25" }),
  getProviderStatus: () => ({ providerId: "test", providerName: "Test" }),
  getHistoricalPrices: async ({ symbol }: { symbol: string }) => {
    if (symbol === fixture.failSymbol) throw new Error("History unavailable");
    return Array.from({ length: 25 }, (_, i) => ({ timestamp: new Date(Date.UTC(2026, 0, i + 1)).toISOString(), close: 100 + i }));
  },
}) }));
beforeEach(() => { fixture.failSymbol = ""; });
const request = (symbols: string[]) => new Request("http://localhost/api/portfolio/analyze", { method: "POST", body: JSON.stringify({ holdings: symbols.map(symbol => ({ symbol, quantity: 1, averageCost: 90 })) }) });
it("computes complete currency portfolios without mixing currencies", async () => {
  const response = await POST(request(["AAPL", "MSFT", "RELIANCE"]));
  const payload = await response.json();
  expect(response.status).toBe(200);
  expect(payload.portfolioRisk.find((group: { currency: string }) => group.currency === "USD").result.symbols).toEqual(["AAPL", "MSFT"]);
  expect(payload.portfolioRisk.find((group: { currency: string }) => group.currency === "INR").result.symbols).toEqual(["RELIANCE"]);
});
it("withholds group risk when one holding lacks history rather than silently dropping it", async () => {
  fixture.failSymbol = "MSFT";
  const payload = await (await POST(request(["AAPL", "MSFT"]))).json();
  expect(payload.holdings).toHaveLength(2);
  expect(payload.portfolioRisk[0].result).toBeNull();
  expect(payload.portfolioRisk[0].error).toContain("Full quote and history coverage");
});
