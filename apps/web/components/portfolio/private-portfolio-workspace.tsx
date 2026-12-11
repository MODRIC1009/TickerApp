"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PORTFOLIO_STORAGE_KEY, validateHoldings, type SavedHolding, type HoldingAnalysis, type PortfolioRiskGroup } from "@/lib/private-portfolio";
import { CorrelatedPortfolioRisk } from "./correlated-portfolio-risk";
import type { ConvertedValuation } from "@/lib/portfolio-fx";

const money = (value: number | null, currency: string) => {
  if (value === null) return "—";
  try { return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 2 }).format(value); }
  catch { return `${value.toFixed(2)} ${currency}`; }
};

export function PrivatePortfolioWorkspace() {
  const [holdings, setHoldings] = useState<SavedHolding[]>([]);
  const [analysis, setAnalysis] = useState<HoldingAnalysis[]>([]);
  const [portfolioRisk, setPortfolioRisk] = useState<PortfolioRiskGroup[]>([]);
  const [reportingCurrency, setReportingCurrency] = useState("");
  const [convertedValuation, setConvertedValuation] = useState<ConvertedValuation | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [provider, setProvider] = useState("");
  const [symbol, setSymbol] = useState("");
  const [quantity, setQuantity] = useState("");
  const [cost, setCost] = useState("");
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    queueMicrotask(() => {
      try {
        const stored = localStorage.getItem(PORTFOLIO_STORAGE_KEY);
        if (stored) setHoldings(validateHoldings(JSON.parse(stored).holdings));
        setSaved(Boolean(stored));
      } catch { setError("Saved holdings could not be loaded. Browser storage may be unavailable or contain invalid data."); }
      setReady(true);
    });
    return () => controller.current?.abort();
  }, []);

  function update(next: SavedHolding[]) {
    controller.current?.abort();
    setBusy(false);
    setHoldings(next);
    setAnalysis([]);
    setPortfolioRisk([]);
    setConvertedValuation(null);
    setError(null);
    try {
      localStorage.setItem(PORTFOLIO_STORAGE_KEY, JSON.stringify({ version: 1, holdings: next }));
      setSaved(true);
    } catch { setSaved(false); setError("Browser storage is unavailable. These changes will be lost when this page closes."); }
  }

  async function analyze() {
    controller.current?.abort();
    const active = new AbortController();
    controller.current = active;
    setBusy(true); setError(null);
    try {
      const response = await fetch("/api/portfolio/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ holdings, ...(reportingCurrency ? { reportingCurrency } : {}) }), signal: active.signal });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "Portfolio analysis failed.");
      if (!active.signal.aborted) { setAnalysis(payload.holdings); setPortfolioRisk(payload.portfolioRisk ?? []); setConvertedValuation(payload.convertedValuation ?? null); setProvider(payload.provider?.providerName ?? ""); }
    } catch (failure) {
      if (!active.signal.aborted) setError(failure instanceof Error ? failure.message : "Analysis failed.");
    } finally { if (!active.signal.aborted) setBusy(false); }
  }

  const groups = new Map<string, { value: number; pnl: number; analyzed: number; weightedRisk: number; riskValue: number }>();
  const pricedCount = analysis.filter(item => item.marketValue !== null).length;
  const incomplete = analysis.length > 0 && pricedCount < holdings.length;
  for (const item of analysis) {
    if (item.marketValue === null) continue;
    const group = groups.get(item.currency) ?? { value: 0, pnl: 0, analyzed: 0, weightedRisk: 0, riskValue: 0 };
    group.value += item.marketValue; group.pnl += item.pnl ?? 0; group.analyzed++;
    if (item.riskScore !== null) { group.weightedRisk += item.riskScore * item.marketValue; group.riskValue += item.marketValue; }
    groups.set(item.currency, group);
  }

  return <div className="space-y-6">
    <section className="glass-panel-elevated rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-xs font-semibold uppercase tracking-widest text-accent">Your investment workspace</p><h2 className="mt-2 text-xl font-semibold">Holdings & risk</h2><p className="mt-2 max-w-2xl text-sm text-muted">Holdings are saved in this browser. Analysis sends them to this site for calculation; they are not stored in a shared server portfolio. Export a backup before clearing browser data.</p></div>
        <span className="rounded-full border border-border px-3 py-1 text-xs text-muted">{!ready ? "Loading…" : saved ? "Saved on this device" : "Local workspace"}</span>
      </div>
      <form className="mt-6 grid gap-3 sm:grid-cols-4" onSubmit={event => {
        event.preventDefault();
        try { update(validateHoldings([...holdings, { symbol, quantity: Number(quantity), averageCost: Number(cost) }])); setSymbol(""); setQuantity(""); setCost(""); }
        catch (failure) { setError(failure instanceof Error ? failure.message : "Invalid holding."); }
      }}>
        <label className="text-xs text-muted">Ticker<input required aria-label="Holding ticker" value={symbol} onChange={e => setSymbol(e.target.value)} placeholder="AAPL" maxLength={64} className="mt-2 w-full rounded-xl border border-border bg-background p-3 text-foreground" /></label>
        <label className="text-xs text-muted">Shares<input required aria-label="Holding quantity" type="number" min="0.000001" step="any" value={quantity} onChange={e => setQuantity(e.target.value)} placeholder="10" className="mt-2 w-full rounded-xl border border-border bg-background p-3 text-foreground" /></label>
        <label className="text-xs text-muted">Average cost · listing currency<input required aria-label="Average cost" type="number" min="0" step="any" value={cost} onChange={e => setCost(e.target.value)} placeholder="150.00" className="mt-2 w-full rounded-xl border border-border bg-background p-3 text-foreground" /></label>
        <button disabled={!ready || busy} className="self-end rounded-xl bg-accent p-3 text-sm font-semibold text-background disabled:opacity-50">Add holding</button>
      </form>
      {error && <p role="alert" className="mt-4 rounded-xl border border-negative/30 p-3 text-sm text-negative">{error}</p>}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <label className="text-xs text-muted">Reporting currency<select aria-label="Reporting currency" disabled={busy} value={reportingCurrency} onChange={event => { setReportingCurrency(event.target.value); setConvertedValuation(null); }} className="ml-2 rounded-xl border border-border bg-background p-2 text-foreground"><option value="">Original currencies</option>{["USD", "EUR", "GBP", "INR", "JPY", "CAD", "AUD", "CHF"].map(currency => <option key={currency} value={currency}>{currency}</option>)}</select></label>
        <button type="button" disabled={!holdings.length || busy} onClick={() => void analyze()} className="rounded-xl border border-accent/30 bg-accent-muted px-4 py-2.5 text-sm font-semibold text-accent disabled:opacity-50">{busy ? "Analyzing holdings…" : "Analyze portfolio"}</button>
        <button type="button" disabled={!holdings.length} onClick={() => {
          const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, holdings }, null, 2)], { type: "application/json" }));
          const anchor = document.createElement("a"); anchor.href = url; anchor.download = "tickerapp-portfolio.json"; anchor.click(); URL.revokeObjectURL(url);
        }} className="rounded-xl border border-border px-4 py-2.5 text-sm disabled:opacity-50">Export backup</button>
        <label className="cursor-pointer rounded-xl border border-border px-4 py-2.5 text-sm">Import backup<input aria-label="Import portfolio backup" type="file" accept="application/json,.json" className="sr-only" onChange={async event => {
          const file = event.target.files?.[0]; if (!file) return;
          try { if (file.size > 16_384) throw new Error("Backup is too large."); const next = validateHoldings(JSON.parse(await file.text()).holdings); update(validateHoldings([...holdings, ...next])); }
          catch (failure) { setError(failure instanceof Error ? failure.message : "Invalid backup."); }
          event.target.value = "";
        }} /></label>
        <p className="text-xs text-muted">Up to 30 holdings. Quotes and history depend on provider coverage and quota.</p>
      </div>
    </section>
    {analysis.length > 0 && <p role="status" className={`rounded-xl border p-4 text-sm ${incomplete ? "border-warning text-warning" : "border-border text-muted"}`}>{pricedCount} of {holdings.length} holdings priced.{incomplete ? " Partial valuation: missing holdings are excluded from every subtotal below. Their value and currency may be unknown; a complete portfolio total is unavailable." : " All holdings have prices; sample prices produce illustrative valuations."}</p>}
    {groups.size > 0 && <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[...groups].map(([currency, group]) => <article key={currency} className="glass-panel rounded-2xl p-5"><p className="text-xs uppercase tracking-widest text-muted">{currency || "Unspecified currency"} {incomplete ? "partial subtotal" : "holdings"}</p><p className="mt-3 font-mono text-2xl">{money(group.value, currency)}</p><p className={`mt-2 text-sm ${group.pnl >= 0 ? "text-accent" : "text-negative"}`}>{incomplete ? "Partial unrealized P&L" : "Unrealized P&L"} {money(group.pnl, currency)}</p><p className="mt-3 text-xs text-muted">Weighted security risk: {group.riskValue > 0 ? `${(group.weightedRisk / group.riskValue).toFixed(0)}/100` : "Unavailable"} · Risk coverage among priced {currency} holdings: {group.value > 0 ? (100 * group.riskValue / group.value).toFixed(0) : 0}%</p></article>)}</section>}
    <CorrelatedPortfolioRisk groups={portfolioRisk} />
    {convertedValuation && <section className="glass-panel rounded-2xl p-5" aria-label="Converted portfolio valuation">
      <h2 className="text-xl font-semibold">Reference-rate valuation</h2>
      {convertedValuation.marketValue === null ? <p role="status" className="mt-3 text-sm text-warning">{convertedValuation.error}</p> : <p className="mt-3 font-mono text-2xl">{money(convertedValuation.marketValue, convertedValuation.currency)}</p>}
      <p className="mt-3 text-sm text-muted">Indicative conversion using each holding’s quote date and available daily reference rates, not executable exchange prices. Different quote dates do not form a synchronized valuation. Sample stock prices still produce illustrative totals. Currency gains, transaction costs, and cross-currency portfolio risk are not included.</p>
      <p className="mt-2 text-xs text-muted">Exchange rates: <a className="underline" href="https://frankfurter.dev/">Frankfurter</a>, sourced from the <a className="underline" href="https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html">European Central Bank</a>; cross-rates calculated from reference rates.</p>
      <ul className="mt-3 space-y-1 text-xs text-muted">{convertedValuation.rates.map(rate => <li key={rate.symbol}>{rate.symbol}: 1 {rate.from} = {rate.rate} {convertedValuation.currency} · FX {rate.rateDate} · quote {rate.quoteDate}</li>)}</ul>
    </section>}
    <section className="glass-panel-elevated overflow-hidden rounded-2xl">
      <div className="border-b border-border p-5"><h2 className="font-semibold">Portfolio positions <span className="ml-2 text-muted">{holdings.length}</span></h2><p className="mt-1 text-xs text-muted">{provider ? `Data: ${provider}. ` : ""}Values are grouped by currency; no assumed FX rates are used. Risk averages do not model portfolio correlations.</p></div>
      {!holdings.length ? <div className="p-12 text-center"><h3 className="text-lg font-semibold">Build your first portfolio</h3><p className="mt-2 text-sm text-muted">Add a ticker, share quantity, and average purchase price to begin.</p></div> : <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-surface text-xs text-muted"><tr>{["Security", "Shares", "Average cost", "Market value", "Unrealized P&L", "Risk", ""].map((label, i) => <th key={i} className="p-4 font-medium">{label}</th>)}</tr></thead><tbody>{holdings.map(holding => {
        const item = analysis.find(row => row.symbol === holding.symbol);
        return <tr key={holding.symbol} className="border-t border-border-subtle align-top"><td className="p-4"><Link prefetch={false} href={`/stocks/${encodeURIComponent(holding.symbol)}`} className="font-semibold text-accent">{holding.symbol}</Link><p className="mt-1 text-xs text-muted">{item?.name}</p>{item?.error && <p className="mt-2 max-w-xs text-xs text-warning">{item.error}</p>}{item?.quoteTimestamp && <p className="mt-1 text-xs text-muted">Quote: {new Date(item.quoteTimestamp).toLocaleString()}</p>}</td><td className="p-4 font-mono">{holding.quantity}</td><td className="p-4 font-mono">{money(holding.averageCost, item?.currency ?? "")}</td><td className="p-4 font-mono">{money(item?.marketValue ?? null, item?.currency ?? "")}</td><td className="p-4 font-mono">{money(item?.pnl ?? null, item?.currency ?? "")}</td><td className="p-4">{item?.riskScore != null ? <><span className="font-mono">{item.riskScore.toFixed(0)}/100</span><p className="mt-1 text-xs text-muted">{item.riskGroup}</p></> : "—"}</td><td className="p-4"><button disabled={busy} aria-label={`Remove ${holding.symbol}`} onClick={() => update(holdings.filter(row => row.symbol !== holding.symbol))} className="text-xs text-muted hover:text-negative">Remove</button></td></tr>;
      })}</tbody></table></div>}
    </section>
  </div>;
}
