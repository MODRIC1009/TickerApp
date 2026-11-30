/** @vitest-environment jsdom */
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, fireEvent } from "@testing-library/react";
import { PortfolioRiskPanel } from "./portfolio-risk-panel";
import { getPortfolioRisk } from "@/lib/portfolio-risk-api";

vi.mock("@/lib/portfolio-risk-api", () => ({ getPortfolioRisk: vi.fn() }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
it("does not refetch when analysis state updates, but supports explicit refresh", async () => {
  vi.mocked(getPortfolioRisk).mockResolvedValue({ portfolioId: "default", score: null, group: null, confidence: null, largestPositionWeight: null, weightedVolatility30d: null, weightedMaxDrawdown: null, weightedVar95: null, analyzedPositions: 0, totalPositions: 0, coveragePercent: 0, drivers: [], positions: [] });
  render(<PortfolioRiskPanel />);
  const refresh = await screen.findByRole("button", { name: "Refresh risk" });
  expect(getPortfolioRisk).toHaveBeenCalledTimes(1);
  fireEvent.click(refresh);
  await waitFor(() => expect(getPortfolioRisk).toHaveBeenCalledTimes(2));
});
