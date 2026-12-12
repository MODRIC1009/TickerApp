import { expect, it } from "vitest";
import type { Instrument } from "@tickerapp/shared";
import { preferredListingAliases, selectPreferredListings, searchPreferredListings } from "./preferred-listings";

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

it("selects Costco Nasdaq and redirects its old London and receipt listings", () => {
  const rows = [stock("0I47:XLON", "Costco Wholesale Corp", "lse"), stock("COST:XNGS", "Costco Wholesale Corp", "nasdaq"), stock("COST:XTSE", "Costco Wholesale Corporation", "tsx", "CAD"), stock("COSTC:XBUE", "Costco Wholesale Corporation CEDEAR", "BCBA", "ARS"), stock("CTO1:XFRA", "Costco Wholesale Corporation Depositary Receipt", "FSX", "EUR")];
  const preferred = selectPreferredListings(rows);
  expect(preferred.map(item => item.symbol)).toEqual(["COST:XNGS"]);
  expect(searchPreferredListings(preferred, "Costco")).toHaveLength(1);
  expect(preferredListingAliases(rows, preferred)).toMatchObject({ "0I47:XLON": "COST:XNGS", "COST:XTSE": "COST:XNGS", "CTO1:XFRA": "COST:XNGS" });
});

it("uses exchange references for companies outside the small built-in catalog", () => {
  const primary = stock("AMZN:XNGS", "Amazon.com Inc.", "nasdaq");
  const rows = [stock("0R1O:XLON", "Amazon.com Inc.", "lse"), primary, stock("AMZN:XTSE", "Amazon.com Inc. - Canadian Depositary Receipt", "tsx", "CAD")];
  expect(selectPreferredListings(rows, [primary]).map(item => item.symbol)).toEqual(["AMZN:XNGS"]);
  const tesla = stock("TSLA:XNGS", "Tesla, Inc.", "nasdaq");
  expect(selectPreferredListings([tesla, stock("TSLA:XBUE", "Tesla Inc. Depositary Receipt (TSLAD)", "BCBA", "ARS"), stock("ZTSL:NEOE", "BMO Tesla Canadian Depositary Receipt (CAD Hedged)", "NEO", "CAD"), stock("TL01:XHAN", "Tesla Inc.                    R", "XHAN", "EUR")], [tesla]).map(item => item.symbol)).toEqual(["TSLA:XNGS"]);
});

it("excludes debt and covered warrants and prioritizes exact company-name searches", () => {
  const primary = stock("AMZN:XNGS", "Amazon.com Inc.", "nasdaq");
  const tesla = stock("TSLA:XNGS", "Tesla, Inc.", "nasdaq");
  const rows = selectPreferredListings([primary, tesla, stock("OTHER:XNYS", "Tesla Exploration Ltd.", "nyse"), stock("BOND:XHAN", "Amazon.com Inc. 4.7% 2032", "XHAN"), stock("NOTE:XHAN", "Amazon.com Inc. Senior Notes Due 2038", "XHAN"), stock("F83861:XMIL", "Vontobel CW27 Tesla Inc", "MTA")]);
  expect(rows).toHaveLength(3);
  expect(searchPreferredListings(rows, "Amazon.com")).toEqual([primary]);
  expect(searchPreferredListings(rows, "Tesla")).toEqual([tesla]);
  expect(selectPreferredListings([stock("BOND:XNYS", "Bond Software Inc.", "nyse")])).toHaveLength(1);
});

it("does not redirect ambiguous names or distinct stable identities", () => {
  const rows = [stock("ABC:XNYS", "United Holdings", "nyse"), stock("UNI:XLON", "United Holdings", "lse", "GBP")];
  expect(preferredListingAliases(rows, selectPreferredListings(rows))).toEqual({});
  const separate = rows.map((row, i) => ({ ...row, identifiers: { isin: `identity-${i}` } }));
  expect(preferredListingAliases(separate, [separate[0]])).toEqual({});
});
