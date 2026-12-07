/** OpenFIGI symbology differs from exchange display symbols. These explicit
 * aliases affect identity requests only, never prices or monetary conversion. */
export function openFigiQuery(query: { ticker: string; mic: string; currency: string }) {
  let ticker = query.ticker;
  if (query.mic === "XHKG" && /^\d+$/.test(ticker)) ticker = ticker.replace(/^0+(?=\d)/, "");
  if (query.mic === "XSES" && ticker === "D05") ticker = "DBS";
  const currency = query.currency === "GBX" ? "GBp" : query.currency === "ZAC" ? "ZAr" : query.currency;
  return { idType: "TICKER", idValue: ticker, micCode: query.mic, currency, marketSecDes: "Equity" };
}
