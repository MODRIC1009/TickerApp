import { afterEach, expect, it, vi } from "vitest";
import { parseListingResponse, validateListingQuery, verifyListing } from "./listing-verification";
vi.mock("./request-budget", () => ({ consumeRequestBudget: vi.fn(async () => true) }));
vi.mock("./shared-store", () => ({ sharedStoreConfig: () => null }));
afterEach(() => vi.unstubAllGlobals());
const query = { ticker: "AAPL", mic: "XNAS", currency: "USD" };
const row = { figi: "BBG000B9XRY4", shareClassFIGI: "BBG001S5N8V8", compositeFIGI: "BBG000B9XRY4", ticker: "AAPL", name: "APPLE INC", marketSector: "Equity", exchCode: "US", securityType: "Common Stock" };
it("requires exchange and currency and preserves numeric tickers", () => {
  expect(validateListingQuery({ ticker: "005930", mic: "xkrx", currency: "krw" })).toEqual({ ticker: "005930", mic: "XKRX", currency: "KRW" });
  expect(() => validateListingQuery({ ticker: "AAPL" })).toThrow();
  expect(() => validateListingQuery({ ...query, mic: "NASDAQ" })).toThrow();
});
it("distinguishes unique, ambiguous and unavailable identity without claiming a primary listing", () => {
  expect(parseListingResponse([{ data: [row] }], query)).toMatchObject({ status: "matched", primaryListing: "not-established" });
  expect(parseListingResponse([{ data: [row, { ...row, figi: "BBG000B9XRY5" }] }], query).status).toBe("ambiguous");
  expect(parseListingResponse([{ warning: "No identifier found." }], query).status).toBe("not-found");
  expect(() => parseListingResponse([{ data: [{ ...row, ticker: "OTHER" }] }], query)).toThrow("inconsistent");
  expect(() => parseListingResponse([{ data: [{ ...row, marketSector: "Govt" }] }], query)).toThrow("inconsistent");
});
it("coalesces equal requests and sends explicit MIC and currency filters", async () => {
  const fetcher = vi.fn().mockResolvedValue(Response.json([{ data: [row] }])); vi.stubGlobal("fetch", fetcher);
  await Promise.all([verifyListing(query), verifyListing(query)]);
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual([{ idType: "TICKER", idValue: "AAPL", micCode: "XNAS", currency: "USD", marketSecDes: "Equity" }]);
});
it("accepts a verified venue alias but rejects unrelated symbols", () => {
  const hk = { ticker: "0700", mic: "XHKG", currency: "HKD" };
  expect(parseListingResponse([{ data: [{ ...row, ticker: "700" }] }], hk).status).toBe("matched");
  expect(() => parseListingResponse([{ data: [{ ...row, ticker: "701" }] }], hk)).toThrow("inconsistent");
});
