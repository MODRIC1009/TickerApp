import { align } from "./investment-lab";

const horizon = 20;
const names = ["Volatility", "Downside", "Momentum", "Drawdown"];
const avg = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

function features(returns: number[]) {
  const mean = avg(returns);
  let wealth = 1,
    peak = 1,
    dd = 0;
  for (const value of returns) {
    wealth *= 1 + value;
    peak = Math.max(peak, wealth);
    dd = Math.min(dd, wealth / peak - 1);
  }
  return [
    Math.sqrt(avg(returns.map((x) => (x - mean) ** 2))),
    Math.sqrt(avg(returns.map((x) => Math.min(0, x) ** 2))),
    wealth - 1,
    dd,
  ];
}

type Example = { x: number[]; y: number };
function fit(rows: Example[]) {
  const y = rows.map((row) => row.y);
  const rate = avg(y);
  if (Math.min(rate, 1 - rate) * rows.length < 10) return null;
  const means = names.map((_, i) => avg(rows.map((r) => r.x[i])));
  const scales = means.map(
    (m, i) => Math.sqrt(avg(rows.map((r) => (r.x[i] - m) ** 2))) || 1,
  );
  const standardize = (row: number[]) =>
    row.map((v, i) => (v - means[i]) / scales[i]);
  const x = rows.map((r) => standardize(r.x));
  const w = names.map(() => 0);
  let intercept = Math.log(rate / (1 - rate));
  const contributions = (v: number[]) => w.map((b, i) => b * v[i]);
  const probability = (v: number[]) =>
    sigmoid(intercept + w.reduce((s, b, i) => s + b * v[i], 0));
  for (let step = 0; step < 100; step++) {
    const errors = x.map((v, i) => probability(v) - y[i]);
    intercept -= 0.4 * avg(errors);
    for (let i = 0; i < w.length; i++) {
      let total = 0;
      for (let j = 0; j < x.length; j++) total += errors[j] * x[j][i];
      w[i] -= 0.4 * (total / x.length + 0.1 * w[i]);
    }
  }
  return {
    rate,
    predict: (v: number[]) => probability(standardize(v)),
    explain: (v: number[]) => contributions(standardize(v)),
  };
}

// Fit on this listing alone. A separate regional sample never enters this model.
export function equityExperiment(bars: { timestamp: string; close: number }[]) {
  if (bars.length < 241) return null;
  let returns: number[];
  try {
    returns = align([bars]).rows.map((row) => row[0]);
  } catch {
    return null;
  }
  const examples: Example[] = [];
  for (let t = horizon; t <= returns.length - horizon; t++) {
    examples.push({
      x: features(returns.slice(t - horizon, t)),
      y: Number(features(returns.slice(t, t + horizon))[3] <= -0.05),
    });
  }
  const split = Math.floor(examples.length * 0.7);
  const model = fit(examples.slice(0, split - horizon));
  const final = fit(examples);
  if (!model || !final) return null;
  const test = examples.slice(split);
  const brier = avg(test.map((r) => (model.predict(r.x) - r.y) ** 2));
  const baseline = avg(test.map((r) => (model.rate - r.y) ** 2));
  const current = features(returns.slice(-horizon));
  const effects = final.explain(current);
  const driver = effects.reduce(
    (best, v, i) => (Math.abs(v) > Math.abs(effects[best]) ? i : best),
    0,
  );
  return {
    brier,
    baseline,
    n: test.length,
    probability: brier < baseline ? final.predict(current) : null,
    driver: names[driver],
    effect: effects[driver],
  };
}
