import { expect, it } from "vitest";
import type { Instrument } from "@tickerapp/shared";
import { issuerKey, listingReferenceCatalog, preferredListingAliases, selectPreferredListings, searchPreferredListings } from "./preferred-listings";

const stock = (symbol: string, name: string, exchangeId: string, currency = "USD"): Instrument => ({ symbol, name, exchangeId, currency, countryCode: "", assetClass: "equity" });

it("matches Microsoft's common-stock name to its Canadian receipt and redirects it to Nasdaq", () => {
  const rows = [stock("MSFT:NEOE", "Microsoft Corp.", "NEO", "CAD"), stock("MSFT:XNGS", "Microsoft Corporation Common Stock", "nasdaq"), stock("0QYP:XLON", "Microsoft Corporation Common Stock", "lse"), stock("ZMSF:NEOE", "Microsoft Corporation", "NEO", "CAD")];
  const selected = selectPreferredListings(rows);
  expect(selected.map(item => item.symbol)).toEqual(["MSFT:XNGS"]);
  expect(preferredListingAliases(rows, selected)).toMatchObject({ "MSFT:NEOE": "MSFT:XNGS", "0QYP:XLON": "MSFT:XNGS", "ZMSF:NEOE": "MSFT:XNGS" });
  expect(searchPreferredListings(selected, "Microsoft")).toEqual(selected);
  expect(selectPreferredListings([...rows].reverse())).toEqual(selected);
});

it.each(["Common Stock", "Common Shares", "Ordinary Shares"])("ignores the generic %s suffix for reference-backed issuers", label => {
  const primary = stock("EXAMPLE:XNYS", `Example Corporation ${label}`, "nyse");
  const rows = [primary, stock("EXAMPLE:NEOE", "Example Corp.", "NEO", "CAD")];
  expect(selectPreferredListings(rows, [primary])).toEqual([primary]);
  expect(issuerKey(primary.name)).toBe("example");
});

it("preserves explicit classes and preferred series when removing generic share labels", () => {
  const rows = [stock("ABC.A:XNYS", "Example Corp Class A Common Stock", "nyse"), stock("ABC.B:XNYS", "Example Corp Class B Common Stock", "nyse"), stock("ABC.P:XNYS", "Example Corp Series A Preferred Stock", "nyse")];
  expect(new Set(rows.map(item => issuerKey(item.name))).size).toBe(3);
  expect(selectPreferredListings(rows, rows)).toHaveLength(3);
  expect(issuerKey("Common Stock Holdings Inc.")).toBe("common stock holdings");
});

it("retains named issuers when the cleaned company name happens to equal its ticker", () => {
  const primary = stock("NIO:XNYS", "NIO Inc. Common Stock", "nyse");
  expect(selectPreferredListings([primary])).toEqual([primary]);
  expect(selectPreferredListings([stock("OPAQUE:XNYS", "OPAQUE", "nyse")])).toEqual([]);
});

it("filters provider-classified derivatives even when the name resembles a company", () => {
  const source = { providerId: "twelve-data", providerSymbol: "ABC" };
  const common = { ...stock("ABC:XNYS", "Example Corp", "nyse"), metadata: { source: { ...source, securityType: "Common Stock" } } };
  const warrant = { ...common, symbol: "ABCW:XNYS", metadata: { source: { ...source, securityType: "Warrant" } } };
  const right = { ...common, symbol: "ABCR:XNYS", metadata: { source: { ...source, securityType: "Right" } } };
  const preferred = { ...common, symbol: "ABC.P:XNYS", metadata: { source: { ...source, securityType: "Preferred Stock" } } };
  const otherPreferred = { ...preferred, symbol: "ABC.Q:XNYS" };
  const selected = selectPreferredListings([common, warrant, right, preferred, otherPreferred], [common]);
  expect(new Set(selected.map(item => item.symbol))).toEqual(new Set(["ABC.P:XNYS", "ABC.Q:XNYS", "ABC:XNYS"]));
  expect(preferredListingAliases([warrant, right, preferred], [common])).toEqual({});
});

it("does not turn conflicting cross-country registrations into a primary-market claim", () => {
  const rows = [stock("DUAL:XNYS", "Dual Holdings", "nyse"), stock("DUAL:XASX", "Dual Holdings", "asx", "AUD")];
  expect(listingReferenceCatalog(rows).has("dual holdings")).toBe(false);
  expect(selectPreferredListings(rows, rows)).toHaveLength(2);
});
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
  expect(selectPreferredListings([stock("AT0000A2QZJ0:XWBO", "Erste Group Bank AG 0% Perpetual Bond", "VSE")])).toHaveLength(0);
});

it("does not redirect ambiguous names or distinct stable identities", () => {
  const rows = [stock("ABC:XNYS", "United Holdings", "nyse"), stock("UNI:XLON", "United Holdings", "lse", "GBP")];
  expect(preferredListingAliases(rows, selectPreferredListings(rows))).toEqual({});
  const separate = rows.map((row, i) => ({ ...row, identifiers: { isin: `identity-${i}` } }));
  expect(preferredListingAliases(separate, [separate[0]])).toEqual({});
});
