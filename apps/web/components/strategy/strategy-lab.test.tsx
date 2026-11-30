/** @vitest-environment jsdom */
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { StrategyLab } from "./strategy-lab";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it("renders return ratios and percentage drawdowns without confusing currency losses", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ result: { summary: { initialCapital: 10000, finalCapital: 12665, totalReturn: 0.2665, maxDrawdown: -1414.7, maxDrawdownPercent: -13.82, tradeCount: 0 } } }) }));
  render(<StrategyLab symbol="AAPL" prices={Array.from({ length: 60 }, (_, i) => ({ timestamp: new Date(Date.UTC(2026, 0, i + 1)).toISOString(), price: 100 + i }))} />);
  fireEvent.click(screen.getByRole("button", { name: "Run backtest" }));
  expect(await screen.findByText("+26.65%")).toBeTruthy();
  expect(screen.getAllByText("-13.82%")).toHaveLength(2);
  expect(screen.queryByText("-1414.70%")).toBeNull();
});
