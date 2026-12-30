import { describe, it, expect } from "vitest";
import {
  align,
  allocate,
  methods,
  estimate,
  walk,
  simulate,
} from "./investment-lab";
import experiment from "./experiment.json";

const rows = Array.from({ length: 150 }, (_, i) => [
  Math.sin(i) * 0.01,
  Math.cos(i) * 0.02,
  0.001 + Math.sin(i / 3) * 0.005,
]);
describe("portfolio research", () => {
  it.each(methods)("keeps %s long only and fully invested", (method) => {
    const w = allocate(estimate(rows), method);
    expect(w.every((v) => v >= 0)).toBe(true);
    expect(w.reduce((a, b) => a + b)).toBeCloseTo(1, 9);
  });
  it("matches diagonal covariance solutions", () => {
    const e = {
      mu: [0.01, 0.01],
      cov: [
        [1, 0],
        [0, 4],
      ],
      corr: [
        [1, 0],
        [0, 1],
      ],
    };
    expect(allocate(e, "Minimum variance")[0]).toBeCloseTo(0.8);
    expect(allocate(e, "Max Sharpe")[0]).toBeCloseTo(0.8);
    expect(allocate(e, "Risk parity")[0]).toBeCloseTo(2 / 3);
    expect(allocate(e, "Hierarchical parity")[0]).toBeCloseTo(0.8);
  });
  it("does not see future returns and deducts entry costs", () => {
    const changed = rows.map((r, i) => (i >= 100 ? [0.2, 0, 0.1] : r));
    expect(walk(rows, "Risk parity", 10).curve.slice(0, 40)).toEqual(
      walk(changed, "Risk parity", 10).curve.slice(0, 40),
    );
    expect(walk(rows, "Risk parity", 10).total).toBeLessThan(
      walk(rows, "Risk parity", 0).total,
    );
  });
  it("keeps contemporaneous hedges intact in all scenarios", () => {
    const hedged = rows.map(([r]) => [r, -r]);
    const result = simulate(hedged, [0.5, 0.5], 0.1);
    expect(result.p05).toBeCloseTo(-0.1);
    expect(result.recovery).toBe(0);
    expect(result.loss).toBe(1);
  });
  it("rejects duplicate dates, splits and insufficient overlap", () => {
    const bars = rows.map((_, i) => ({
      timestamp: new Date(2020, 0, i + 1).toISOString(),
      close: 10,
    }));
    expect(() => align([[...bars, bars[0]]])).toThrow(/duplicate/);
    expect(() => align([bars, bars.slice(-40)])).toThrow(/common/);
    expect(() =>
      align([[{ ...bars[0], close: 100 }, ...bars.slice(1)]]),
    ).toThrow(/split/);
  });
  it("reconstructs each published probability from SHAP log odds", () => {
    expect(experiment.forecasts).toHaveLength(5);
    for (const item of experiment.forecasts) {
      const raw = Object.values(item.shap).reduce((a, b) => a + b, item.base);
      expect(1 / (1 + Math.exp(-raw))).toBeCloseTo(item.probability, 5);
      expect(item.low).toBeLessThanOrEqual(item.probability);
      expect(item.high).toBeGreaterThanOrEqual(item.probability);
    }
  });
});
