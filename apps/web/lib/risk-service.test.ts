import { describe, expect, it } from "vitest";
import { alignBenchmarkReturns } from "./risk-service";
import type { OHLCVBar } from "@tickerapp/shared";

const bar = (day: number, close: number): OHLCVBar => ({ timestamp: `2026-01-${String(day).padStart(2, "0")}T00:00:00.000Z`, open: close, high: close, low: close, close, volume: 100 });

describe("benchmark alignment", () => {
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
