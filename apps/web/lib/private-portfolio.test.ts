import { describe, expect, it } from "vitest";
import { validateHoldings } from "./private-portfolio";

describe("private portfolio input", () => {
  it("does not count a verified primary-listing alias as a separate holding", () => {
    expect(() => validateHoldings([{ symbol: "AAPL", quantity: 1, averageCost: 100 }, { symbol: "AAPL:XNGS", quantity: 1, averageCost: 100 }])).toThrow("only once");
    expect(validateHoldings([{ symbol: "NVDA:XNGS", quantity: 1, averageCost: 100 }])[0].symbol).toBe("NVDA");
    expect(validateHoldings([{ symbol: "AAPL:XMEX", quantity: 1, averageCost: 100 }])[0].symbol).toBe("AAPL:XMEX");
  });
  it("normalizes tickers without changing quantities", () => {
    expect(validateHoldings([{ symbol: " aapl ", quantity: 0.5, averageCost: 100 }])).toEqual([{ symbol: "AAPL", quantity: 0.5, averageCost: 100 }]);
  });
  it.each([NaN, Infinity, 0, -1])("rejects invalid quantity %s", quantity => {
    expect(() => validateHoldings([{ symbol: "AAPL", quantity, averageCost: 100 }])).toThrow();
  });
  it("rejects duplicate holdings after normalization", () => {
    expect(() => validateHoldings([{ symbol: "AAPL", quantity: 1, averageCost: 1 }, { symbol: "aapl", quantity: 2, averageCost: 2 }])).toThrow("only once");
  });
  it("bounds the workload", () => { expect(() => validateHoldings(Array(31).fill({}))).toThrow("30"); });
});
