import { expect, it } from "vitest";
import { selectChartHistory } from "./chart-history";
const bar = (timestamp: string, close = 100) => ({ timestamp, open: close, high: close, low: close, close, volume: 1 });
it("sorts observations and removes duplicate dates and invalid prices", () => {
  const data = selectChartHistory([bar("2026-03-03", 103), bar("2026-03-01"), bar("2026-03-03", 104), bar("invalid"), bar("2026-03-02", NaN)], 31);
  expect(data.map(item => item.close)).toEqual([100, 104]);
});
it("uses the last observed session rather than today's date", () => {
  expect(selectChartHistory([bar("2020-01-01"), bar("2020-01-31")], 31)).toHaveLength(2);
});
it("does not substitute older observations for an incomplete short range", () => {
  expect(selectChartHistory([bar("2026-01-01"), bar("2026-05-01")], 31)).toHaveLength(1);
});
