import { afterEach, expect, it, vi } from "vitest";
import type { HoldingAnalysis } from "./private-portfolio";
const holding = (currency = "INR", value = 100): HoldingAnalysis => ({ symbol: "TEST", quantity: 1, averageCost: 50, name: "Test", currency, price: value, marketValue: value, pnl: 50, quoteTimestamp: "2026-01-05T15:00:00Z", riskScore: null, riskGroup: null, riskConfidence: null, error: null });
afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });
it("converts every holding and coalesces identical dated FX lookups", async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json({ date: "2026-01-05", base: "INR", quote: "USD", rate: 0.012 })); vi.stubGlobal("fetch", fetch);
  const { convertPortfolioValue } = await import("./portfolio-fx");
  const [result] = await Promise.all([convertPortfolioValue([holding(), holding("USD", 20)], "USD"), convertPortfolioValue([holding()], "USD")]);
  expect(result.marketValue).toBeCloseTo(21.2);
  expect(result.rates[0].rateDate).toBe("2026-01-05");
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch.mock.calls[0][0]).toContain("providers/ecb/rate/INR/USD?date=2026-01-05");
});
it.each([
  { date: "2026-01-06", base: "INR", quote: "USD", rate: 0.012 },
  { date: "2025-01-05", base: "INR", quote: "USD", rate: 0.012 },
  { date: "2026-01-05", base: "USD", quote: "INR", rate: 83 },
  { date: "2026-01-05", base: "INR", quote: "USD", rate: 0 },
])("withholds totals for invalid provider evidence %j", async data => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(data)));
  const { convertPortfolioValue } = await import("./portfolio-fx");
  expect((await convertPortfolioValue([holding("USD"), holding()], "USD")).marketValue).toBeNull();
});
it("keeps unavailable holdings in the coverage check and never emits a partial total", async () => {
  const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
  const { convertPortfolioValue } = await import("./portfolio-fx");
  const result = await convertPortfolioValue([holding("USD"), { ...holding(), marketValue: null }], "USD");
  expect(result.marketValue).toBeNull(); expect(result.error).toContain("partial totals"); expect(fetch).not.toHaveBeenCalled();
});
it("removes failed requests from cache so a later retry can recover", async () => {
  const fetch = vi.fn().mockResolvedValueOnce(new Response(null, { status: 429 })).mockResolvedValueOnce(Response.json({ date: "2026-01-02", base: "INR", quote: "USD", rate: 0.012 })); vi.stubGlobal("fetch", fetch);
  const { convertPortfolioValue } = await import("./portfolio-fx");
  expect((await convertPortfolioValue([holding()], "USD")).marketValue).toBeNull();
  expect((await convertPortfolioValue([holding()], "USD")).marketValue).toBeCloseTo(1.2);
});
