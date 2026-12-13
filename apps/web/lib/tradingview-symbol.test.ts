import { expect, it } from "vitest";
import { tradingViewSymbol } from "./tradingview-symbol";

it.each([
  ["WMT:XNGS", "nasdaq", "NASDAQ:WMT"],
  ["COST:XNGS", "nasdaq", "NASDAQ:COST"],
  ["JPM:XNYS", "nyse", "NYSE:JPM"],
  ["INFY:XNSE", "nse", "NSE:INFY"],
  ["NAB:XASX", "asx", "ASX:NAB"],
  ["7203:XTKS", "jpx", "TSE:7203"],
  ["AAPL", "nasdaq", "NASDAQ:AAPL"],
  ["RELIANCE", "nse", "NSE:RELIANCE"],
])("maps %s to its chart venue without a duplicated MIC", (symbol, exchangeId, expected) => {
  expect(tradingViewSymbol({ symbol, exchangeId })).toBe(expected);
});

it("does not guess Nasdaq for unsupported or malformed listings", () => {
  expect(tradingViewSymbol({ symbol: "ABC:XXXX", exchangeId: "unknown" })).toBeNull();
  expect(tradingViewSymbol({ symbol: "ABC", exchangeId: "constructor" })).toBeNull();
  expect(tradingViewSymbol({ symbol: "NASDAQ:WMT:XNGS", exchangeId: "nasdaq" })).toBeNull();
  expect(tradingViewSymbol({ symbol: "", exchangeId: "nasdaq" })).toBeNull();
});
