"use client";
import { useState } from "react";
import experiment from "@/lib/experiment.json";

const pct = (n: number) => (n * 100).toFixed(1) + "%";
const order = (obj: Record<string, number>) =>
  Object.entries(obj).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
const holdout = experiment.folds[experiment.folds.length - 1];

export function ModelReport() {
  const [region, setRegion] = useState("Developed");
  const f =
    experiment.forecasts.find((item) => item.region === region) ??
    experiment.forecasts[0];
  const { regime } = f;
  const { coverage } = regime;
  const attribution = order(f.shap);
  return (
    <section id="models">
      <p className="text-xs font-medium tracking-widest">
        RESEARCH SNAPSHOT · {experiment.asOf}
      </p>
      <h2>Regional risk models</h2>
      <p className="hidden print:block">{f.region.replaceAll("_", " ")}</p>
      <p>
        How often might a regional market fall at least 5% from a peak over the
        next 20 sessions? These historical estimates apply to regional
        portfolios only. The forecast window may already have passed.
      </p>
      <div className="controls">
        <label>
          Market region
          <select value={f.region} onChange={(e) => setRegion(e.target.value)}>
            {experiment.forecasts.map((item) => (
              <option key={item.region} value={item.region}>
                {item.region.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="stats">
        {[
          ["Drawdown probability", pct(f.probability)],
          ["Risk band", f.band],
          ["Model range", pct(f.low) + " – " + pct(f.high)],
          ["Annualized volatility", pct(f.volatility)],
          ["Downside deviation", pct(f.downside)],
        ].map(([label, value]) => (
          <div key={label}>
            <small>{label}</small>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <small>
        Lower below 25%, moderate from 25%, elevated from 50%. Range shows
        classifier disagreement, not a confidence interval. Volatility and
        downside use a separate random forest.
      </small>
      <div className="grid gap-x-10 md:grid-cols-2">
        <div>
          <h3>What moved the estimate?</h3>
          {attribution.slice(0, 6).map(([feature, v]) => (
            <div className="mb-3" key={feature}>
              <div className="flex justify-between">
                <span>{feature}</span>
                <span>
                  {v > 0 ? "+" : ""}
                  {v.toFixed(3)}
                </span>
              </div>
              <div
                className={"bar " + (v < 0 ? "negative" : "")}
                style={{
                  width: pct(Math.abs(v) / (Math.abs(attribution[0][1]) || 1)),
                }}
              />
            </div>
          ))}
          <small>
            Largest TreeSHAP effects in log odds relative to {f.base.toFixed(3)}
            . Positive values raise the estimate. Associations do not establish
            cause.
          </small>
        </div>
        <div>
          <h3>Market regime · {regime.hmm}</h3>
          <p>
            Filtered hidden Markov state. K-means indicates{" "}
            {regime.kmeans.toLowerCase()} conditions and the Gaussian mixture
            indicates {regime.mixture.toLowerCase()} conditions. Last volatility
            shift signal on {regime.lastShift ?? "no recorded date"}.
          </p>
          <h3>Daily loss-limit breaches</h3>
          {Object.entries(regime.breaches).map(([label, v]) => (
            <p key={label}>
              {label} · {pct(v.mean)} over {v.size} sessions
            </p>
          ))}
          <p className="mt-3">
            After a breach, the next breach rate was {pct(coverage.after)}{" "}
            versus {pct(coverage.normal)} otherwise.
          </p>
          <small>
            Prior-day regime, rolling 252-day 5th percentile. Kupiec p ={" "}
            {coverage.kupiec.toPrecision(3)} · Christoffersen conditional
            coverage p = {coverage.christoffersen.toPrecision(3)}. Values below
            0.05 flag a potential failure.
          </small>
        </div>
      </div>
      <details>
        <summary>
          Model card · {experiment.model} · {experiment.version}
        </summary>
        <p>
          {experiment.provenance.source.name} · five USD regional total-return
          series. Three expanding windows with a 20-session gap. The first two
          selected tree depth by Brier score. The final window is held out. The
          snapshot refits on all mature labels. Overlapping horizons and regions
          reduce effective sample size.
        </p>
        <h3>
          Final window · {holdout.start} to {holdout.end} ·{" "}
          {holdout.rows.toLocaleString("en-US")} observations
        </h3>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Classifier</th>
                <th>Brier ↓</th>
                <th>Log loss ↓</th>
                <th>Avg. precision ↑</th>
                <th>F1 at 0.5 ↑</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(holdout.scores).map(([name, s]) => (
                <tr key={name}>
                  <td>{name}</td>
                  {[s.brier, s.logLoss, s.averagePrecision, s.f1].map(
                    (v, i) => (
                      <td key={i}>{v.toFixed(4)}</td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h3>Volatility error · lower is better</h3>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Target</th>
                <th>MAE</th>
                <th>RMSE</th>
                <th>QLIKE</th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ["Volatility", holdout.volatility],
                  ["Trailing volatility", holdout.baseline],
                  ["Downside", holdout.downside],
                  ["Trailing downside", holdout.downsideBase],
                ] as const
              ).map(([name, s]) => (
                <tr key={name}>
                  <td>{name}</td>
                  <td>{pct(s.mae)}</td>
                  <td>{pct(s.rmse)}</td>
                  <td>{s.qlike.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h3>Calibration by probability bin</h3>
        {experiment.calibration.map((bin) => (
          <p key={bin.predicted}>
            {pct(bin.predicted)} predicted · {pct(bin.observed)} observed ·{" "}
            {bin.n} cases
          </p>
        ))}
        <h3>Feature diagnostics</h3>
        <p>
          Largest mean absolute SHAP values on a sample of the final period
          using the refitted model
        </p>
        <p>
          {order(experiment.importance)
            .slice(0, 4)
            .map(([name, n]) => name + " " + n.toFixed(3))
            .join(" · ")}
        </p>
        <p>
          Largest shifts in feature means, measured in training standard
          deviations
        </p>
        <p>
          {order(experiment.drift)
            .slice(0, 4)
            .map(([name, n]) => name + " " + n.toFixed(3))
            .join(" · ")}
        </p>
      </details>
    </section>
  );
}
