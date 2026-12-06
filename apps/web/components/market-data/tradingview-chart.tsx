"use client";
import { useEffect, useRef, useState } from "react";

/** Official hosted widget; data stays inside TradingView and is not scraped. */
export function TradingViewChart({ symbol = "NASDAQ:AAPL" }: { symbol?: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<"loading" | "loaded" | "unavailable">("loading");
  useEffect(() => {
    const host = container.current;
    if (!host) return;
    const widget = document.createElement("div");
    widget.className = "tradingview-widget-container__widget";
    widget.style.height = "100%";
    const script = document.createElement("script");
    script.src = "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
    script.async = true;
    script.onerror = () => setStatus("unavailable");
    script.textContent = JSON.stringify({ autosize: true, symbol, interval: "D", timezone: "Etc/UTC", theme: "dark", style: "1", locale: "en", allow_symbol_change: true, hide_top_toolbar: false, withdateranges: true, details: true, calendar: false, support_host: "https://www.tradingview.com" });
    // Defer insertion so React's development effect replay cancels the first
    // script before it starts downloading against a detached container.
    let frame: HTMLIFrameElement | null = null;
    const loaded = () => { window.clearTimeout(timeout); setStatus("loaded"); };
    const observer = new MutationObserver(() => {
      const next = host.querySelector("iframe");
      if (next && next !== frame) {
        frame?.removeEventListener("load", loaded);
        frame = next;
        frame.addEventListener("load", loaded);
      }
    });
    observer.observe(host, { childList: true, subtree: true });
    const timeout = window.setTimeout(() => setStatus("unavailable"), 20_000);
    const timer = window.setTimeout(() => { setStatus("loading"); host.replaceChildren(widget, script); }, 0);
    return () => { observer.disconnect(); frame?.removeEventListener("load", loaded); script.onerror = null; window.clearTimeout(timer); window.clearTimeout(timeout); host.replaceChildren(); };
  }, [symbol, attempt]);
  return <section className="space-y-3">
    <p className="text-sm text-muted">Market chart supplied by TradingView. Use its symbol search to explore other stocks. Prices may be delayed or unavailable by exchange; see the widget’s data status. This data does not feed TickerApp’s sample risk calculations.</p>
    {status !== "loaded" && <div role="status" className="rounded-lg border border-border p-3 text-sm text-muted">{status === "loading" ? "Loading market chart…" : "The embedded chart has not loaded. Your connection or browser may be blocking it. Open TradingView directly or retry."}{status === "unavailable" && <button type="button" className="ml-3 text-accent underline" onClick={() => setAttempt(value => value + 1)}>Retry chart</button>}</div>}
    <div ref={container} role="region" className="tradingview-widget-container h-[580px] w-full" aria-label={`TradingView market chart for ${symbol}`} />
    <a href={`https://www.tradingview.com/chart/?symbol=${encodeURIComponent(symbol)}`} target="_blank" rel="noopener noreferrer" className="text-sm text-accent">View chart on TradingView</a>
    <p className="text-xs text-muted">Charts by TradingView. If the chart is blocked by your browser, use the link above.</p>
  </section>;
}
