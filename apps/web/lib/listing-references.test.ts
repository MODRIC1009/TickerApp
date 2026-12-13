import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Instrument } from "@tickerapp/shared";
import { getListingReferences, matchExchangeRegister, parseListingCsv } from "./listing-references";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
beforeEach(() => { vi.stubEnv("SECURITY_DIRECTORY_PROVIDER", ""); });
const primary: Instrument = { symbol: "AMZN:XNGS", name: "Amazon.com Inc.", exchangeId: "nasdaq", countryCode: "US", currency: "USD", assetClass: "equity" };

it("matches NSE and ASX by both venue/ticker and issuer name", () => {
  const india = { ...primary, symbol: "EXAMPLE:XNSE", name: "Example Industries Ltd.", exchangeId: "nse", countryCode: "IN", currency: "INR" };
  const unrelated = { ...india, name: "Another Company Limited" };
  const nse = "SYMBOL,NAME OF COMPANY,SERIES\nEXAMPLE,Example Industries Limited,EQ\n";
  expect(matchExchangeRegister([india, unrelated, { ...india, exchangeId: "BSE" }], nse, "nse", "SYMBOL", "NAME OF COMPANY")).toEqual([india]);
  const australia = { ...primary, symbol: "ABC:XASX", name: "Example, Australia Limited", exchangeId: "asx", countryCode: "AU", currency: "AUD" };
  const asx = 'ASX listed companies\n\nCompany name,ASX code,GICS industry group\n"Example, Australia Limited","ABC","Materials"\n';
  expect(matchExchangeRegister([australia], asx, "asx", "ASX code", "Company name")).toEqual([australia]);
  expect(parseListingCsv('"unterminated')).toEqual([]);
  expect(matchExchangeRegister([australia], '<html>Service unavailable</html>', "asx", "ASX code", "Company name")).toEqual([]);
});

it("retains working international references when another registry is unavailable", async () => {
  vi.stubEnv("PUBLIC_DEMO_MODE", "0"); vi.stubEnv("SEC_USER_AGENT", "");
  const india = { ...primary, symbol: "EXAMPLE:XNSE", name: "Example Industries Ltd.", exchangeId: "nse", countryCode: "IN", currency: "INR" };
  const australia = { ...primary, symbol: "ABC:XASX", exchangeId: "asx", countryCode: "AU", currency: "AUD" };
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url.includes('nseindia')) return new Response('SYMBOL,NAME OF COMPANY\nEXAMPLE,Example Industries Limited\n');
    throw new Error('Unavailable');
  }));
  expect(await getListingReferences([india, australia])).toEqual([india]);
});

it("matches registration tickers and exchanges, excluding foreign ADRs and ambiguous classes", async () => {
  vi.stubEnv("SEC_USER_AGENT", "TickerApp tests contact@example.com");
  vi.stubEnv("PUBLIC_DEMO_MODE", "0");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ fields: ["ticker", "exchange"], data: [["AMZN", "Nasdaq"], ["HSBC", "NYSE"], ["ABC.A", "NYSE"], ["ABC.B", "NYSE"]] })));
  const foreign = { ...primary, symbol: "HSBC:XNYS", name: "HSBC Holdings plc Sponsored ADR", exchangeId: "nyse" };
  const classes = ["ABC.A", "ABC.B"].map(symbol => ({ ...primary, symbol: `${symbol}:XNYS`, name: "Example Corp", exchangeId: "nyse" }));
  expect(await getListingReferences([primary, foreign, ...classes])).toEqual([primary]);
});

it("keeps public demo offline and handles reference outages without inventing mappings", async () => {
  vi.stubEnv("SEC_USER_AGENT", "TickerApp tests contact@example.com");
  vi.stubEnv("PUBLIC_DEMO_MODE", "1");
  const fetch = vi.fn().mockRejectedValue(new Error("Offline"));
  vi.stubGlobal("fetch", fetch);
  expect(await getListingReferences([primary])).toEqual([]);
  expect(fetch).not.toHaveBeenCalled();
  vi.stubEnv("PUBLIC_DEMO_MODE", "0");
  expect(await getListingReferences([primary])).toEqual([]);
});

it("loads exchange references for public discovery without enabling live prices", async () => {
  vi.stubEnv("PUBLIC_DEMO_MODE", "1");
  vi.stubEnv("SECURITY_DIRECTORY_PROVIDER", "twelve-data");
  vi.stubEnv("SEC_USER_AGENT", "TickerApp tests contact@example.com");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ fields: ["ticker", "exchange"], data: [["AMZN", "Nasdaq"]] })));
  expect(await getListingReferences([primary])).toEqual([primary]);
});
