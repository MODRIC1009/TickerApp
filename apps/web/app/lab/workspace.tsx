"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  PORTFOLIO_STORAGE_KEY,
  validateHoldings,
} from "@/lib/private-portfolio";
import type { SecReportedFact } from "@/lib/sec-fundamentals";
import { align } from "@/lib/investment-lab";
import { equityExperiment } from "@/lib/equity-model";
import { PortfolioStudy } from "./study";
import { FilingSearch } from "./filings";

type Stock = {
  cik?: string;
  symbol: string;
  name: string;
  currency: string;
  sample: boolean;
  bars: { timestamp: string; close: number }[];
  facts: SecReportedFact[];
  note?: string;
};
const key = "tickerapp.lab.watchlist.v1";
const parse = (s: string) => [
  ...new Set(
    s
      .toUpperCase()
      .split(/[,\s]+/)
      .filter(Boolean),
  ),
];
const pct = (n: number | null) =>
  n === null ? "—" : (100 * n).toFixed(1) + "%";

function factors(stock: Stock) {
  const ratio = (top: string, bottom: string) => {
    const a = stock.facts.find((f) => f.label === top),
      b = stock.facts.find((f) => f.label === bottom);
    return a &&
      b &&
      b.value > 0 &&
      a.unit === b.unit &&
      a.periodStart === b.periodStart &&
      a.periodEnd === b.periodEnd &&
      a.form === b.form &&
      a.filed === b.filed
      ? a.value / b.value
      : null;
  };
  const bars = [...stock.bars].sort((a, b) =>
    a.timestamp.localeCompare(b.timestamp),
  );
  return {
    ...stock,
    model: equityExperiment(bars),
    margin: ratio("Net income", "Revenue"),
    leverage: ratio("Total liabilities", "Total assets"),
    momentum:
      bars.length > 20 && bars.at(-21)!.close > 0
        ? bars.at(-1)!.close / bars.at(-21)!.close - 1
        : null,
    latest: bars.at(-1)?.timestamp.slice(0, 10),
  };
}

export function Workspace({ initial }: { initial: string }) {
  const [symbols, setSymbols] = useState(initial || "AAPL, MSFT, NVDA");
  const [stocks, setStocks] = useState<ReturnType<typeof factors>[]>([]);
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [filter, setFilter] = useState("All stocks");
  const [saved, setSaved] = useState("");
  const [currency, setCurrency] = useState("");
  useEffect(() => {
    queueMicrotask(() => {
      try {
        const list = localStorage.getItem(key);
        if (list) {
          setSaved(list);
          setSymbols(
            [...new Set([initial, ...parse(list)].filter(Boolean))]
              .slice(0, 8)
              .join(", "),
          );
        }
      } catch {
        setMessage("Browser storage unavailable.");
      }
    });
  }, [initial]);
  function loadPortfolio() {
    try {
      const list = validateHoldings(
        JSON.parse(localStorage.getItem(PORTFOLIO_STORAGE_KEY) ?? "{}")
          .holdings,
      );
      if (!list.length) throw Error();
      setSymbols(list.map((h) => h.symbol).join(", "));
      setMessage("Loaded symbols only. Choose up to eight.");
    } catch {
      setMessage("No saved holdings available.");
    }
  }
  async function compare() {
    const items = parse(symbols);
    if (items.length < 1 || items.length > 8) {
      setMessage("Choose one to eight symbols.");
      return;
    }
    setBusy(true);
    setFilter("All stocks");
    setStocks([]);
    setCurrency("");
    const failures: string[] = [];
    for (const [i, symbol] of items.entries()) {
      setMessage("Loading " + symbol + " · " + (i + 1) + " of " + items.length);
      try {
        if (i) await new Promise((resolve) => setTimeout(resolve, 1050));
        const response = await fetch(
          "/api/lab?symbol=" + encodeURIComponent(symbol),
          { signal: AbortSignal.timeout(125000) },
        );
        const data = await response.json();
        if (!response.ok) throw Error(data.error || "Coverage unavailable");
        const item = factors(data);
        setStocks((prev) => [...prev, item]);
      } catch (e) {
        failures.push(
          symbol + " · " + (e instanceof Error ? e.message : "Request failed"),
        );
      }
    }
    setBusy(false);
    setMessage(failures.join(" / ") || "Comparison updated.");
  }
  const shown = stocks.filter(
    (s) =>
      filter === "All stocks" ||
      (filter === "Profitable"
        ? s.margin !== null && s.margin > 0
        : filter === "Liabilities under 50%"
          ? s.leverage !== null && s.leverage < 0.5
          : s.momentum !== null && s.momentum > 0),
  );
  const currencies = [
    ...new Set(shown.filter((s) => s.bars.length).map((s) => s.currency)),
  ];
  const group = currencies.includes(currency) ? currency : currencies[0];
  const included = shown.filter(
    (s) => s.currency === group && s.bars.length > 0,
  );
  let input,
    issue = "";
  try {
    if (included.length) input = align(included.map((s) => s.bars));
  } catch (e) {
    issue = (e as Error).message;
  }
  return (
    <>
      <section id="compare">
        <h2>Stock comparison</h2>
        <p>
          Use exact symbols from <Link href="/markets">Markets</Link>. Save up
          to eight on this browser. Comparing sends symbols to TickerApp.
        </p>
        <form
          className="controls"
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy) void compare();
          }}
        >
          <label className="min-w-0 grow">
            Watchlist
            <input
              maxLength={640}
              value={symbols}
              onChange={(e) => setSymbols(e.target.value)}
            />
          </label>
          <button className="primary" disabled={busy}>
            Compare stocks
          </button>
          <button
            type="button"
            onClick={() => {
              try {
                const list = parse(symbols);
                if (!list.length || list.length > 8) {
                  setMessage("Choose one to eight symbols.");
                  return;
                }
                localStorage.setItem(key, list.join(", "));
                setSaved(list.join(", "));
                setMessage("Watchlist saved.");
              } catch {
                setMessage("Could not save watchlist.");
              }
            }}
          >
            Save list
          </button>
          <button type="button" onClick={loadPortfolio}>
            Use portfolio symbols
          </button>
          {saved && (
            <button
              type="button"
              onClick={() => {
                try {
                  localStorage.removeItem(key);
                  setSaved("");
                  setMessage("Saved list removed.");
                } catch {
                  setMessage("Storage unavailable.");
                }
              }}
            >
              Forget list
            </button>
          )}
        </form>
        <p role="status">{message}</p>
        {!!stocks.length && (
          <>
            <div className="controls">
              <label>
                Screen results
                <select
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  {[
                    "All stocks",
                    "Profitable",
                    "Liabilities under 50%",
                    "Positive 20-session return",
                  ].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <button onClick={() => window.print()}>Print / Save PDF</button>
            </div>
            {stocks.some((s) => s.sample) && (
              <p>
                <b>Sample prices.</b> Return and portfolio calculations are
                illustrative. SEC facts have separate reporting dates.
              </p>
            )}
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      "Stock",
                      "Currency",
                      "Last close date",
                      "20 sessions",
                      "Net margin",
                      "Liabilities / assets",
                    ].map((v) => (
                      <th key={v}>{v}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((s) => (
                    <tr key={s.symbol}>
                      <td>
                        <Link href={"/stocks/" + encodeURIComponent(s.symbol)}>
                          {s.symbol}
                        </Link>
                        <small>{s.name}</small>
                      </td>
                      <td>{s.currency}</td>
                      <td>{s.latest ?? "No history"}</td>
                      <td>{pct(s.momentum)}</td>
                      <td>{pct(s.margin)}</td>
                      <td>{pct(s.leverage)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!shown.length && (
              <p>No stocks match. Missing values are excluded from filters.</p>
            )}
            <small>
              Ratios require matching USD periods and filing dates within each
              company. Compare periods before interpreting differences across
              companies.
            </small>
            {shown.map((s) => (
              <details key={"model-" + s.symbol}>
                <summary>{s.symbol} · Stock drawdown experiment</summary>
                <p>
                  {s.sample
                    ? "Illustration using synthetic prices."
                    : "Research using provider closes."}{" "}
                  A regularized logistic model tests whether a 5% peak-to-trough
                  decline occurs in the next 20 observations. The last 30% of
                  labeled rows are reserved for testing after a 20-observation
                  gap. Overlapping periods limit the effective sample.
                </p>
                {s.model ? (
                  <>
                    <p>
                      Brier loss on {s.model.n} rows ·{" "}
                      {s.model.brier.toFixed(4)} model /{" "}
                      {s.model.baseline.toFixed(4)} training base rate. Lower is
                      better.
                    </p>
                    {s.model.probability === null ? (
                      <p>
                        Estimate withheld because the model did not outperform
                        the base rate.
                      </p>
                    ) : (
                      <p>
                        Experimental estimate as of {s.latest} ·{" "}
                        {pct(s.model.probability)}. Largest log-odds
                        contribution from {s.model.driver.toLowerCase()} (
                        {s.model.effect.toFixed(3)}). This short test cannot
                        establish future accuracy.
                      </p>
                    )}
                  </>
                ) : (
                  <p>
                    Estimate withheld. Requires 241 valid closes, no flagged
                    jumps and at least ten examples of each outcome in training.
                  </p>
                )}
              </details>
            ))}
            {shown.map((s) => (
              <details key={s.symbol}>
                <summary>
                  {s.symbol} ·{" "}
                  {s.facts.length
                    ? s.facts.length + " filing facts"
                    : "Filing data unavailable"}
                </summary>
                <p>{s.note}</p>
                {s.facts.map((f) => (
                  <p key={f.label}>
                    {f.label} · {f.value.toLocaleString("en-US")} {f.unit} ·{" "}
                    {f.periodStart ? f.periodStart + " to " : "ending "}
                    {f.periodEnd} ·{" "}
                    <a href={f.sourceUrl}>
                      {f.form} filed {f.filed}
                    </a>
                  </p>
                ))}
                {s.cik && <FilingSearch cik={s.cik} symbol={s.symbol} />}
              </details>
            ))}
          </>
        )}
      </section>
      <section id="portfolio">
        <h2>Allocation & stress tests</h2>
        {!busy && shown.some((s) => !s.bars.length) && (
          <p>
            Excluded for missing price history ·{" "}
            {shown
              .filter((s) => !s.bars.length)
              .map((s) => s.symbol)
              .join(", ")}
          </p>
        )}
        {currencies.length > 1 && (
          <label>
            Analysis currency
            <select value={group} onChange={(e) => setCurrency(e.target.value)}>
              {currencies.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        )}
        {input && !busy ? (
          <PortfolioStudy
            {...input}
            sample={included.some((s) => s.sample)}
            symbols={included.map((s) => s.symbol)}
            currency={group}
          />
        ) : (
          <p>
            {issue ||
              "Compare stocks with daily history to run the study. Only matching currency and common dates are included."}
          </p>
        )}
      </section>
    </>
  );
}
