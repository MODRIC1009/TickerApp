import { describe, expect, it, vi } from "vitest";
import { alignBenchmarkReturns, continuousDailyHistory, getRiskAnalysis } from "./risk-service";
import { getMarketDataService } from "./market-data";
import type { OHLCVBar } from "@tickerapp/shared";
vi.mock("./market-data", () => ({ getMarketDataService: vi.fn() }));

const bar = (day: number, close: number): OHLCVBar => ({ timestamp: `2026-01-${String(day).padStart(2, "0")}T00:00:00.000Z`, open: close, high: close, low: close, close, volume: 100 });

describe("benchmark alignment", () => {
  it("excludes long gaps from daily annualization and prefers the newer tied segment", () => {
    expect(continuousDailyHistory([bar(1, 100), bar(2, 101), bar(12, 110), bar(13, 111)]).map(item => item.close)).toEqual([110, 111]);
    expect(continuousDailyHistory([bar(5, 101), bar(2, 100)])).toHaveLength(2);
  });
  it("rejects invalid dates, invalid prices and duplicate sessions", () => {
    for (const bars of [[bar(1, 100), bar(1, 101)], [bar(1, 0)], [bar(1, NaN)], [{ ...bar(1, 100), timestamp: "2026-02-30" }]]) {
      expect(() => continuousDailyHistory(bars)).toThrow("Daily history");
    }
  });
  it("keeps historical risk available without a quote and reports actual observation dates", async () => {
    vi.mocked(getMarketDataService).mockReturnValue({
      getProviderStatus: () => ({ providerId: "test", providerName: "Test data" }),
      getInstrument: async () => ({ countryCode: "US", currency: "USD" }),
      getQuote: async () => { throw new Error("quota exceeded"); },
      getHistoricalPrices: async () => Array.from({ length: 25 }, (_, i) => bar(i + 1, 100 + i)),
    } as unknown as ReturnType<typeof getMarketDataService>);
    const analysis = await getRiskAnalysis("NVDA");
    expect(Number.isFinite(analysis.result.score)).toBe(true);
    expect(analysis.provenance.quoteTimestamp).toBeNull();
    expect(analysis.provenance.historyEndDate).toBe("2026-01-25");
    expect(analysis.provenance.limitations?.join(" ")).toContain("Quote unavailable");
  });
  it("matches return periods instead of trailing array positions", () => {
    const result = alignBenchmarkReturns([bar(1, 100), bar(2, 110), bar(4, 121), bar(5, 133.1)], [bar(1, 200), bar(2, 220), bar(3, 230), bar(4, 240), bar(5, 264)]);
    expect(result.assetReturns).toHaveLength(2);
    expect(result.benchmarkReturns).toHaveLength(2);
    result.assetReturns.forEach(value => expect(value).toBeCloseTo(0.1));
    result.benchmarkReturns.forEach(value => expect(value).toBeCloseTo(0.1));
  });
  it("does not invent alignment for disjoint histories", () => {
    expect(alignBenchmarkReturns([bar(1, 100), bar(2, 110)], [bar(3, 100), bar(4, 110)]).assetReturns).toEqual([]);
  });
});
