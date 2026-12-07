import { describe, expect, it } from "vitest";
import { calculateRisk } from "./risk-engine";
import cases from "./risk-reference.json";

describe("independent Python statistical reference", () => {
  for (const fixture of cases) it(`matches every risk measurement for ${fixture.name}`, () => {
    const result = calculateRisk({ symbol: fixture.name, returns: fixture.returns, benchmarkReturns: fixture.benchmarkReturns });
    for (const [metric, expected] of Object.entries(fixture.expected)) {
      expect(result.metrics[metric as keyof typeof result.metrics], metric).toBeCloseTo(expected, 10);
    }
  });
});
