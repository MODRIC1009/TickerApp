import { expect, it } from "vitest";
import { calculatePortfolioRisk } from "./portfolio-risk";

function prices(returns: number[]) {
  let close = 100;
  return [0, ...returns].map((value, i) => { close *= 1 + value; return { timestamp: new Date(Date.UTC(2026, 0, i + 1)).toISOString(), close }; });
}
const returns = Array.from({ length: 20 }, (_, i) => i % 2 ? -0.02 : 0.02);

it("accounts for offsetting correlations instead of averaging security volatility", () => {
  const result = calculatePortfolioRisk([{ symbol: "A", marketValue: 100, prices: prices(returns) }, { symbol: "B", marketValue: 100, prices: prices(returns.map(value => -value)) }]);
  expect(result.correlations[0][1]).toBeCloseTo(-1);
  expect(result.annualizedVolatility).toBeCloseTo(0);
  expect(result.maxDrawdown).toBeCloseTo(0);
  expect(result.effectiveHoldings).toBe(2);
});
it("matches independently calculated sample variance and concentration", () => {
  const result = calculatePortfolioRisk([{ symbol: "A", marketValue: 300, prices: prices(returns) }, { symbol: "B", marketValue: 100, prices: prices(returns.map(value => -value)) }]);
  expect(result.annualizedVolatility).toBeCloseTo(Math.sqrt(20 * 0.01 ** 2 / 19) * Math.sqrt(252));
  expect(result.var95).toBeCloseTo(0.01);
  expect(result.cvar95).toBeCloseTo(0.01);
  expect(result.concentration).toBeCloseTo(0.625);
  expect(result.effectiveHoldings).toBeCloseTo(1.6);
});
it("pairs both dates of return periods when one asset has missing observations", () => {
  const data = prices(Array.from({ length: 49 }, (_, i) => i % 2 ? -0.01 : 0.01));
  const result = calculatePortfolioRisk([{ symbol: "A", marketValue: 100, prices: data }, { symbol: "B", marketValue: 100, prices: data.filter((_, i) => i !== 10) }]);
  expect(result.observations).toBe(38);
  expect(result.startDate).toBe(data[11].timestamp.slice(0, 10));
});
it("matches the closed-form drawdown for twenty consecutive one-percent losses", () => {
  const result = calculatePortfolioRisk([{ symbol: "A", marketValue: 100, prices: prices(Array(20).fill(-0.01)) }]);
  expect(result.maxDrawdown).toBeCloseTo(1 - 0.99 ** 20, 12);
  expect(result.var95).toBeCloseTo(0.01, 12);
  expect(result.cvar95).toBeCloseTo(0.01, 12);
  expect(result.annualizedVolatility).toBeCloseTo(0, 12);
});
it("refuses to treat monthly observations as daily returns", () => {
  const monthly = Array.from({ length: 25 }, (_, i) => ({ timestamp: new Date(Date.UTC(2024, i, 1)).toISOString(), close: 100 + i }));
  expect(() => calculatePortfolioRisk([{ symbol: "A", marketValue: 100, prices: monthly }])).toThrow("consecutive daily");
});
it("does not invent a correlation for constant prices", () => {
  const result = calculatePortfolioRisk([{ symbol: "A", marketValue: 100, prices: prices(Array(20).fill(0)) }]);
  expect(result.correlations[0][0]).toBeNull();
  expect(result.annualizedVolatility).toBe(0);
});
it("rejects incomplete histories, invalid weights and duplicate securities", () => {
  const asset = { symbol: "A", marketValue: 100, prices: prices(returns) };
  expect(() => calculatePortfolioRisk([{ ...asset, prices: asset.prices.slice(0, 10) }])).toThrow("20 matching");
  expect(() => calculatePortfolioRisk([{ ...asset, marketValue: NaN }])).toThrow("positive");
  expect(() => calculatePortfolioRisk([asset, asset])).toThrow("Duplicate");
});
