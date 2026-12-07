import { expect, it } from "vitest";
import type { Instrument } from "@tickerapp/shared";
import { selectPreferredListings, searchPreferredListings } from "./preferred-listings";

const stock = (symbol: string, name: string, exchangeId: string, currency = "USD"): Instrument => ({ symbol, name, exchangeId, currency, countryCode: "", assetClass: "equity" });
it("never merges uncatalogued companies solely because their names match", () => {
  const rows = [stock("ABC:XNYS", "United Holdings", "nyse"), stock("UNI:XLON", "United Holdings", "lse", "GBP")];
  expect(selectPreferredListings(rows)).toHaveLength(2);
  expect(selectPreferredListings(rows.map(row => ({ ...row, identifiers: { isin: "GB0000000001" } })))).toHaveLength(1);
});
it("keeps NASDAQ Apple and NVIDIA instead of foreign listings and receipts", () => {
  const rows = [stock("AAPL:XTSE", "Apple Inc.", "tsx", "CAD"), stock("AAPL:XNGS", "Apple Inc.", "nasdaq"), stock("4AAPL:XMIL", "APPLE", "MTA", "EUR"), stock("AAPL34:BVMF", "Apple Inc. BDR", "b3", "BRL"), stock("NVDA:XTSE", "Nvidia Corporation", "tsx", "CAD"), stock("NVDA:XNGS", "NVIDIA Corporation", "nasdaq"), stock("NVDA80:XBKK", "Depositary Receipt on Nvidia Corporation Issued by Krungthai Bank", "SET", "THB")];
  expect(selectPreferredListings(rows).map(item => item.symbol)).toEqual(["AAPL:XNGS", "NVDA:XNGS"]);
  expect(selectPreferredListings([...rows].reverse())).toEqual(selectPreferredListings(rows));
});
it("prefers the catalogued home market for non-US companies", () => {
  expect(selectPreferredListings([stock("SAP:XNYS", "SAP SE", "nyse"), stock("SAP:XETR", "SAP SE", "xetra", "EUR")])[0].symbol).toBe("SAP:XETR");
});
it("preserves unrelated issuers with the same ticker and explicit share classes", () => {
  const rows = [stock("ABC:XNYS", "Alpha Industries Inc.", "nyse"), stock("ABC:XLON", "Another Business plc", "lse", "GBP"), stock("GOOGL:XNGS", "Alphabet Inc. Class A", "nasdaq"), stock("GOOG:XNGS", "Alphabet Inc. Class C", "nasdaq")];
  expect(selectPreferredListings(rows)).toHaveLength(4);
});
it("exact ticker searches exclude substring matches and derivatives", () => {
  const rows = selectPreferredListings([stock("AAPL:XNGS", "Apple Inc.", "nasdaq"), stock("AAPLUSTRAD:XBOM", "Aa Plus Tradelink Ltd.", "BSE"), stock("11297:XHKG", "SG NVDA Call 170 19 Jul 2027", "hkex")]);
  expect(searchPreferredListings(rows, "aapl").map(item => item.symbol)).toEqual(["AAPL:XNGS"]);
  expect(searchPreferredListings(rows, "tradelink")).toHaveLength(1);
  expect(rows).toHaveLength(2);
});
