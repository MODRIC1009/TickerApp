"use client";
import { useEffect, useRef, useState } from "react";

/** Official widget runs in an opaque-origin frame without access to our storage. */
export function TradingViewChart({ symbol = "NASDAQ:AAPL" }: { symbol?: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<"loading" | "loaded" | "unavailable">("loading");
  useEffect(() => {
    const host = container.current;
    if (!host) return;
    const frame = document.createElement("iframe");
    frame.title = `Isolated TradingView chart for ${symbol}`;
    frame.setAttribute("sandbox", "allow-scripts allow-popups");
    frame.className = "h-full w-full border-0";
    frame.referrerPolicy = "no-referrer";
    const nonce = document.querySelector<HTMLScriptElement>("script[nonce]")?.nonce ?? "";
    const settings = JSON.stringify({ autosize: true, symbol, interval: "D", timezone: "Etc/UTC", theme: "dark", style: "1", locale: "en", allow_symbol_change: true, hide_top_toolbar: false, withdateranges: true, details: true, calendar: false, support_host: "https://www.tradingview.com" }).replace(/</g, "\\u003c");
    // srcdoc inherits our nonce CSP. Strict-dynamic permits the trusted loader;
    // omitting allow-same-origin prevents access to parent DOM/localStorage.
    frame.srcdoc = `<!doctype html><html lang="en"><head><style>html,body,.tradingview-widget-container,.tradingview-widget-container__widget{margin:0;height:100%;width:100%;background:#07090d}</style></head><body><div class="tradingview-widget-container"><div class="tradingview-widget-container__widget"></div></div><script nonce="${nonce}">
const host=document.querySelector('.tradingview-widget-container');
const observer=new MutationObserver(()=>{const chart=host.querySelector('iframe');if(chart&&!chart.dataset.observed){chart.dataset.observed='1';chart.addEventListener('load',()=>parent.postMessage({tickerChart:'loaded'},'*'));}});
observer.observe(host,{childList:true,subtree:true});
const script=document.createElement('script');script.src='https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';script.async=true;script.textContent=JSON.stringify(${settings});script.onerror=()=>parent.postMessage({tickerChart:'unavailable'},'*');host.append(script);
</script></body></html>`;
    const receive = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow || !["loaded", "unavailable"].includes(event.data?.tickerChart)) return;
      window.clearTimeout(timeout); setStatus(event.data.tickerChart);
    };
    window.addEventListener("message", receive);
    const timeout = window.setTimeout(() => setStatus("unavailable"), 20_000);
    const timer = window.setTimeout(() => { setStatus("loading"); host.replaceChildren(frame); }, 0);
    return () => { window.removeEventListener("message", receive); window.clearTimeout(timer); window.clearTimeout(timeout); host.replaceChildren(); };
  }, [symbol, attempt]);
  return <section className="space-y-3">
    <p className="text-sm text-muted">Market chart supplied by TradingView. Use its symbol search to explore other stocks. Prices may be delayed or unavailable by exchange; see the widget’s data status. This data does not feed TickerApp’s sample risk calculations.</p>
    {status !== "loaded" && <div role="status" className="rounded-lg border border-border p-3 text-sm text-muted">{status === "loading" ? "Loading market chart…" : "The embedded chart has not loaded. Your connection or browser may be blocking it. Open TradingView directly or retry."}{status === "unavailable" && <button type="button" className="ml-3 text-accent underline" onClick={() => setAttempt(value => value + 1)}>Retry chart</button>}</div>}
    <div ref={container} role="region" className="tradingview-widget-container h-[580px] w-full" aria-label={`TradingView market chart for ${symbol}`} />
    <a href={`https://www.tradingview.com/chart/?symbol=${encodeURIComponent(symbol)}`} target="_blank" rel="noopener noreferrer" className="text-sm text-accent">View chart on TradingView</a>
    <p className="text-xs text-muted">Charts by TradingView. If the chart is blocked by your browser, use the link above.</p>
  </section>;
}
