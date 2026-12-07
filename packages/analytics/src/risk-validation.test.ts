import { expect, it } from "vitest";
import { validateRiskHistory } from "./risk-validation";
const rows = Array.from({ length: 600 }, (_, i) => ({ date: new Date(Date.UTC(2020, 0, i + 1)).toISOString().slice(0, 10), value: i % 20 === 0 ? -0.02 : 0.001 }));
it("uses only prior observations and reports all held-out outcomes", () => {
  const report = validateRiskHistory(rows, 100);
  expect(report.observations).toBe(500);
  expect(report.evaluationStart).toBe(rows[100].date);
  expect(report.var95Exceptions).toBe(25);
  expect(Object.values(report.transitions).reduce((a, b) => a + b)).toBe(499);
  expect(report.scoreBuckets.reduce((a, b) => a + b.observations, 0)).toBe(500);
  expect(report.calibrationStatus).toBe("not-certified");
  const altered = rows.map(row => ({ ...row })); altered[599].value = -0.9;
  expect(validateRiskHistory(altered, 100).var95Exceptions).toBe(26);
});
it("rejects short, duplicate, unordered, impossible-date and invalid-return samples", () => {
  expect(() => validateRiskHistory(rows.slice(0, 200))).toThrow();
  for (const invalid of [{ ...rows[2], date: rows[1].date }, { ...rows[2], date: "2020-02-30" }, { ...rows[2], value: NaN }, { ...rows[2], value: -1 }]) {
    expect(() => validateRiskHistory(rows.map((row, i) => i === 2 ? invalid : row))).toThrow();
  }
});
