import { useState, useMemo } from "react";
import { evaluate, methods, type Method } from "@/lib/investment-lab";
const pct = (v: number) => (100 * v).toFixed(1) + "%";
const heat = (v: number) => ({
  backgroundColor:
    "rgba(" +
    (v < 0 ? "255,92,108," : "53,208,127,") +
    Math.min(0.28, Math.abs(v) * 0.3) +
    ")",
});
export function PortfolioStudy({
  rows,
  dates,
  symbols,
  currency,
  sample,
}: {
  rows: number[][];
  dates: string[];
  symbols: string[];
  currency: string;
  sample: boolean;
}) {
  const [method, setMethod] = useState<Method>("Minimum variance");
  const [cost, setCost] = useState(10),
    [period, setPeriod] = useState(20),
    [shock, setShock] = useState(10);
  const study = useMemo(
    () => evaluate(rows, method, cost, shock / 100, period),
    [rows, method, cost, shock, period],
  );
  const {
    strategy,
    equal,
    first,
    weights,
    simulation,
    frontier,
    corr,
    sensitivity,
  } = study;
  const lines = [strategy, equal, first],
    labels = [method, "Equal weight", symbols[0] + " buy & hold (gross)"];
  const all = lines.flatMap((s) => s.curve);
  const min = Math.min(1, ...all),
    max = Math.max(1.001, ...all);
  function download() {
    const data = [
      ["symbol", "weight", "currency", "end", "method", "source"],
      ...symbols.map((s, i) => [
        s.replace(/[^A-Z0-9.:_-]/g, "").replace(/^-+/, ""),
        weights[i],
        currency.replace(/[^A-Z]/g, ""),
        dates.at(-1),
        method,
        sample ? "Sample" : "Provider",
      ]),
      [
        "net return",
        "max drawdown",
        "basis points",
        "rebalance sessions",
        "shock",
        "loss probability",
      ],
      [strategy.total, strategy.dd, cost, period, shock / 100, simulation.loss],
    ];
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([data.map((row) => row.join(",")).join("\r\n")], {
        type: "text/csv",
      }),
    );
    link.download = "tickerapp-study.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <>
      <p>
        {sample ? "Sample" : "Provider"} closes · {currency} ·{" "}
        {symbols.join(" / ")} · {rows.length} aligned returns through{" "}
        {dates.at(-1)}
      </p>
      <p className="hidden print:block">
        {method} · {cost} bps per side · rebalance every {period} sessions · initial shock −{shock}%
      </p>
      <div className="controls">
        <label>
          Allocation
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value as Method)}
          >
            {methods.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label>
          Cost per side
          <select value={cost} onChange={(e) => setCost(+e.target.value)}>
            {[0, 5, 10, 25, 50, 100].map((n) => (
              <option key={n} value={n}>
                {n} bps
              </option>
            ))}
          </select>
        </label>
        <label>
          Rebalance every
          <select value={period} onChange={(e) => setPeriod(+e.target.value)}>
            {[5, 20, 60].map((n) => (
              <option key={n} value={n}>
                {n} sessions
              </option>
            ))}
          </select>
        </label>
        <button onClick={download}>Export study CSV</button>
      </div>
      <h3>Target weights · last 60 observations</h3>
      <div className="stats">
        {weights.map((w, i) => (
          <div key={symbols[i]}>
            <small>{symbols[i]}</small>
            <strong>{pct(w)}</strong>
            <div className="bar" style={{ width: pct(w) }} />
          </div>
        ))}
      </div>
      <details>
        <summary>Correlation heatmap & efficient frontier</summary>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>60 returns</th>
                {symbols.map((s) => (
                  <th key={s}>{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {corr.map((row, i) => (
                <tr key={i}>
                  <th>{symbols[i]}</th>
                  {row.map((v, j) => (
                    <td key={j} style={heat(v)}>
                      {corr[i][i] && corr[j][j] ? v.toFixed(2) : "—"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Illustrative long-only frontier from annualized sample means and
          covariance with 20% diagonal shrinkage. Estimates can be unstable.
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Volatility</th>
                <th>Mean return</th>
                {symbols.map((s) => (
                  <th key={s}>{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {frontier.map((p, i) => (
                <tr key={i}>
                  <td>{pct(p.vol)}</td>
                  <td>{pct(p.annual)}</td>
                  {p.w.map((w, j) => (
                    <td key={j}>{pct(w)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <h3>
        Walk-forward performance · {dates[60]} to {dates.at(-1)}
      </h3>
      <svg
        viewBox="0 0 700 158"
        role="img"
        aria-label="Growth of one unit for the three strategies listed below"
      >
        {lines.map((s, i) => (
          <polyline
            key={i}
            fill="none"
            stroke={["#35d07f", "#76b5ff", "#ffc45b"][i]}
            strokeWidth="2"
            points={[1, ...s.curve]
              .map((v, j) =>
                [
                  (j * 698) / s.curve.length + 1,
                  153 - (148 * (v - min)) / (max - min),
                ].join(","),
              )
              .join(" ")}
          />
        ))}
      </svg>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {[
                "Strategy",
                "Return",
                "Drawdown",
                "Longest dip",
                "Sharpe",
                "Sortino",
              ].map((s) => (
                <th key={s}>{s}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lines.map((s, i) => (
              <tr key={i}>
                <td style={{ color: ["#35d07f", "#76b5ff", "#ffc45b"][i] }}>
                  {labels[i]}
                </td>
                <td>{pct(s.total)}</td>
                <td>{pct(s.dd)}</td>
                <td>{s.longest} sessions</td>
                <td>{s.sharpe?.toFixed(2) ?? "—"}</td>
                <td>{s.sortino?.toFixed(2) ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <small>
        Weights use the prior 60 returns and drift between trades. Costs include
        entry and both sides of rebalances. Turnover{" "}
        {strategy.turnover.toFixed(2)}×. Ratios use 252 sessions and zero cash
        yield. Close returns may omit dividends and adjustments. Today’s stock
        selection introduces survivorship bias.
      </small>
      <details>
        <summary>Robustness to trading costs</summary>
        <p>
          Net returns by frequency and fee. Choosing the best result after
          seeing this table can overfit the period.
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Sessions</th>
                <th>Free</th>
                <th>10 bps</th>
                <th>50 bps</th>
              </tr>
            </thead>
            <tbody>
              {sensitivity.map(([days, ...row]) => (
                <tr key={days}>
                  <td>{days}</td>
                  {row.map((r, i) => (
                    <td style={heat(r)} key={i}>
                      {pct(r)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <h3>60-session stress test</h3>
      <label>
        Initial portfolio shock
        <select value={shock} onChange={(e) => setShock(+e.target.value)}>
          {[0, 5, 10, 20, 30].map((v) => (
            <option value={v} key={v}>
              {-v}%
            </option>
          ))}
        </select>
      </label>
      <div className="stats">
        {[
          ["Finish below start", simulation.loss],
          ["5th percentile", simulation.p05],
          ["Median", simulation.median],
          ["95th percentile", simulation.p95],
          ["Worst 5% mean", simulation.tail],
          ...(shock
            ? [["Regain start at least once", simulation.recovery]]
            : []),
        ].map(([label, v]) => (
          <div key={label}>
            <small>{label}</small>
            <strong>{pct(Number(v))}</strong>
          </div>
        ))}
      </div>
      <small>
        10,000 repeatable paths draw five consecutive sessions at a time across
        all selected stocks. Constant weights, no fees. Historical scenarios
        cannot capture unprecedented events.
      </small>
    </>
  );
}
