import { expect, it } from "vitest";
import { equityExperiment } from "./equity-model";

const bars = Array.from({ length: 360 }, (_, i) => ({
  timestamp: new Date(Date.UTC(2024, 0, i + 1)).toISOString(),
  close: 100 + 10 * Math.sin(i / 10),
}));

it("evaluates only mature future outcomes and ignores the input ordering", () => {
  const result = equityExperiment(bars);
  expect(result?.n).toBe(96);
  expect(result?.brier).toBeLessThan(result!.baseline);
  expect(result?.probability).toBeGreaterThanOrEqual(0);
  expect(result?.probability).toBeLessThanOrEqual(1);
  expect(equityExperiment([...bars].reverse())).toEqual(result);
});

it("withholds unsupported, single-class or discontinuous estimates", () => {
  expect(equityExperiment(bars.slice(0, 240))).toBeNull();
  expect(equityExperiment(bars.map((b) => ({ ...b, close: 10 })))).toBeNull();
  expect(
    equityExperiment([{ ...bars[0], close: 200 }, ...bars.slice(1)]),
  ).toBeNull();
});
