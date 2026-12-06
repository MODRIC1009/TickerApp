import { expect, it } from "vitest";
import { calculateRisk } from "./risk-engine";
import { runBacktest } from "./backtest";
import { calculatePortfolioRisk } from "./portfolio-risk";

it("reports no empirical tail loss when every observation is a gain", () => {
  const { metrics } = calculateRisk({ symbol: "GAINS", returns: Array(90).fill(0.01) });
  expect(metrics.var95).toBe(0); expect(metrics.cvar95).toBe(0); expect(metrics.maxDrawdown).toBe(0);
});

it("matches hand-calculated volatility, beta and 25% peak-to-trough loss", () => {
  const returns = Array.from({ length: 30 }, (_, i) => i % 2 ? -0.25 : 1 / 3);
  const { metrics } = calculateRisk({ symbol: "EXACT", returns, benchmarkReturns: returns.map(r => r / 2) });
  // Equally many +1/3 and -1/4 observations: mean 1/24, deviation 7/24.
  expect(metrics.volatility30d).toBeCloseTo(Math.sqrt(30 / 29) * 7 / 24 * Math.sqrt(252), 10);
  expect(metrics.beta).toBeCloseTo(2, 10); expect(metrics.correlation).toBeCloseTo(1, 10);
  expect(metrics.maxDrawdown).toBeCloseTo(0.25, 10);
  expect(metrics.var95).toBeCloseTo(0.25, 10); expect(metrics.cvar95).toBeCloseTo(0.25, 10);
});

it("makes a flat-price completed round trip lose both entry and exit fees", () => {
  const result = runBacktest([100, 110, 120, 100, 100, 100].map((price, i) => ({ price, timestamp: `2026-01-0${i + 1}` })), {
    symbol: "FEES", initialCapital: 1010, transactionFeePercent: 1,
    strategy: { id: "momentum", name: "Momentum", shortPeriod: 2, longPeriod: 3, rsiPeriod: 2, rsiOversold: 30, rsiOverbought: 70 },
  });
  // Signal at 120 buys at the next price 100; later negative signal sells at 100.
  expect(result.trades.map(t => t.side)).toEqual(["buy", "sell"]);
  expect(result.trades[0].quantity).toBeCloseTo(10);
  expect(result.trades[1].realizedPnl).toBeCloseTo(-20);
  expect(result.summary.netProfit).toBeCloseTo(-20);
  expect(result.summary.winRate).toBe(0);
});

it("cancels equal opposite asset returns with equal constant portfolio weights", () => {
  let a = 100, b = 100;
  const first = [{ timestamp: "2026-01-01", close: a }], second = [{ timestamp: "2026-01-01", close: b }];
  for (let i = 1; i <= 30; i++) {
    const r = i % 2 ? 0.01 : -0.01;
    a *= 1 + r; b *= 1 - r;
    const timestamp = new Date(Date.UTC(2026, 0, i + 1)).toISOString();
    first.push({ timestamp, close: a }); second.push({ timestamp, close: b });
  }
  const result = calculatePortfolioRisk([{ symbol: "A", marketValue: 100, prices: first }, { symbol: "B", marketValue: 100, prices: second }]);
  expect(result.annualizedVolatility).toBeCloseTo(0, 10);
  expect(result.correlations[0][1]).toBeCloseTo(-1, 10);
  expect(result.maxDrawdown).toBeCloseTo(0, 10);
  expect(result.concentration).toBe(0.5); expect(result.effectiveHoldings).toBe(2);
});
