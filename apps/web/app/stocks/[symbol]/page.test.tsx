import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import StockPage from "./page";

const mocks = vi.hoisted(() => ({
  provider: vi.fn(), instrument: vi.fn(), quote: vi.fn(), history: vi.fn(), risk: vi.fn(), directory: vi.fn(),
}));
vi.mock("@/lib/market-data", () => ({ getMarketDataService: () => ({
  getDefaultProvider: mocks.provider, getInstrument: mocks.instrument,
  getQuote: mocks.quote, getHistoricalPrices: mocks.history,
}) }));
vi.mock("@/lib/security-directory", () => ({ getSecurityDirectory: mocks.directory }));
vi.mock("@/lib/risk-service", () => ({ getRiskAnalysis: mocks.risk }));
vi.mock("@/components/market-data/tradingview-chart", () => ({ TradingViewChart: ({ symbol }: { symbol: string }) => <div data-chart-symbol={symbol} /> }));
vi.mock("@/components/market-data/price-history-chart", () => ({ PriceHistoryChart: () => null }));
vi.mock("@/components/market-data/company-profile", () => ({ CompanyProfile: () => null }));
vi.mock("@/components/research/stock-research-panel", () => ({ StockResearchPanel: () => null }));
vi.mock("@/components/strategy/strategy-lab", () => ({ StrategyLab: () => null }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("SECURITY_DIRECTORY_PROVIDER", "twelve-data");
  mocks.provider.mockReturnValue({ id: "demo" });
  mocks.instrument.mockRejectedValue(new Error("Instrument was not found."));
  mocks.quote.mockRejectedValue(new Error("Quote unavailable"));
  mocks.history.mockRejectedValue(new Error("History unavailable"));
  mocks.risk.mockRejectedValue(new Error("Provider offline"));
});
afterEach(() => { vi.unstubAllEnvs(); });

it.each([
  ["WMT:XNGS", "Walmart Inc.", "nasdaq", "NASDAQ:WMT"],
  ["COST:XNGS", "Costco Wholesale Corp", "nasdaq", "NASDAQ:COST"],
  ["INFY:XNSE", "Infosys Ltd.", "nse", "NSE:INFY"],
  ["NAB:XASX", "National Australia Bank Limited", "asx", "ASX:NAB"],
])("renders directory-only %s without invoking unsupported sample analytics", async (symbol, name, exchangeId, chart) => {
  mocks.directory.mockResolvedValue({ instruments: [{ symbol, name, exchangeId, countryCode: "US", currency: "USD", assetClass: "equity" }] });
  const html = renderToStaticMarkup(await StockPage({ params: Promise.resolve({ symbol }) }));
  expect(html).toContain(name);
  expect(html).toContain(`data-chart-symbol="${chart}"`);
  expect(html).toContain("Chart-only listing");
  expect(html).toContain("Quantitative risk unavailable");
  expect(html).not.toContain("Risk engine unavailable");
  expect(html).not.toContain("was not found");
  expect(html).not.toContain("analytics on this page use sample data");
  expect(mocks.quote).not.toHaveBeenCalled();
  expect(mocks.history).not.toHaveBeenCalled();
  expect(mocks.risk).not.toHaveBeenCalled();
});

it("continues requesting existing sample-stock analytics", async () => {
  mocks.instrument.mockResolvedValue({ symbol: "AAPL", name: "Apple Inc.", exchangeId: "nasdaq", countryCode: "US", currency: "USD", assetClass: "equity" });
  mocks.quote.mockResolvedValue({ symbol: "AAPL", price: 232.45, change: 1.82, changePercent: 0.79, volume: 48210000, timestamp: "2026-09-05T10:00:00Z" });
  mocks.history.mockResolvedValue([]);
  mocks.risk.mockResolvedValue(null);
  const html = renderToStaticMarkup(await StockPage({ params: Promise.resolve({ symbol: "AAPL" }) }));
  expect(html).toContain("Sample quote");
  expect(html).not.toContain("Chart-only listing");
  expect(mocks.quote).toHaveBeenCalledWith("AAPL");
  expect(mocks.history).toHaveBeenCalled();
  expect(mocks.risk).toHaveBeenCalledWith("AAPL");
});

it("does not mask genuine live-provider failures as sample coverage limits", async () => {
  mocks.provider.mockReturnValue({ id: "twelve-data" });
  mocks.directory.mockResolvedValue({ instruments: [{ symbol: "WMT:XNGS", name: "Walmart Inc.", exchangeId: "nasdaq", countryCode: "US", currency: "USD", assetClass: "equity" }] });
  const html = renderToStaticMarkup(await StockPage({ params: Promise.resolve({ symbol: "WMT:XNGS" }) }));
  expect(html).toContain("Provider offline");
  expect(html).not.toContain("Chart-only listing");
  expect(mocks.risk).toHaveBeenCalledWith("WMT:XNGS");
});
