type Vector = number[];
type Matrix = Vector[];
const sum = (x: Vector) => x.reduce((a, b) => a + b, 0);
const mean = (x: Vector) => sum(x) / x.length;
const dot = (x: Vector, y: Vector) => x.reduce((s, v, i) => s + v * y[i], 0);
const product = (m: Matrix, w: Vector) => m.map((row) => dot(row, w));
const normalize = (x: Vector) => {
  const s = sum(x);
  return x.map((v) => v / s);
};
const variance = (m: Matrix, w: Vector) => dot(w, product(m, w));
export const methods = [
  "Equal weight",
  "Minimum variance",
  "Max Sharpe",
  "Risk parity",
  "Hierarchical parity",
] as const;
export type Method = (typeof methods)[number];

export function align(series: { timestamp: string; close: number }[][]) {
  if (!series.length || series.length > 8)
    throw Error("Select one to eight stocks.");
  const maps = series.map((bars) => {
    const prices = new Map<string, number>();
    for (const bar of bars) {
      const date = bar.timestamp.slice(0, 10);
      if (
        !/^\d{4}-\d\d-\d\d$/.test(date) ||
        !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date ||
        prices.has(date) ||
        !Number.isFinite(bar.close) ||
        bar.close <= 0
      )
        throw Error("Invalid or duplicate daily close.");
      prices.set(date, bar.close);
    }
    return prices;
  });
  const dates = [...maps[0].keys()]
    .filter((d) => maps.every((m) => m.has(d)))
    .sort()
    .slice(-1261);
  if (dates.length < 82)
    throw Error("At least 82 common daily closes are needed.");
  const rows = dates
    .slice(1)
    .map((d, i) => maps.map((m) => m.get(d)! / m.get(dates[i])! - 1));
  if (rows.some((row) => row.some((r) => Math.abs(r) > 0.45)))
    throw Error(
      "Large price jump detected. Check split adjustments before analysis.",
    );
  return { dates: dates.slice(1), rows };
}

export function estimate(rows: Matrix) {
  const cols = rows[0].map((_, i) => rows.map((row) => row[i]));
  const mu = cols.map(mean);
  const centered = cols.map((col, i) => col.map((v) => v - mu[i]));
  const raw = centered.map((a) =>
    centered.map((b) => dot(a, b) / (rows.length - 1)),
  );
  const corr = raw.map((a, i) =>
    a.map((v, j) => v / Math.sqrt(raw[i][i] * raw[j][j]) || 0),
  );
  // Fixed 20% shrinkage toward the diagonal plus a small numerical floor.
  const cov = raw.map((a, i) =>
    a.map((v, j) => (i === j ? Math.max(v, 1e-10) : v * 0.8)),
  );
  return { mu, cov, corr };
}
type Estimate = ReturnType<typeof estimate>;

function hierarchical({ cov, corr, mu }: Estimate) {
  const w = mu.map(() => 1);
  type Cluster = { ids: number[]; left?: Cluster; right?: Cluster };
  const groups: Cluster[] = mu.map((_, i) => ({ ids: [i] }));
  while (groups.length > 1) {
    let best = -Infinity,
      a = 0,
      b = 1;
    groups.forEach((g, i) =>
      groups.slice(i + 1).forEach((h, k) => {
        const similarity = Math.max(
          ...g.ids.flatMap((u) => h.ids.map((v) => corr[u][v])),
        );
        if (similarity > best) {
          best = similarity;
          a = i;
          b = i + 1 + k;
        }
      }),
    );
    const [right] = groups.splice(b, 1),
      [left] = groups.splice(a, 1);
    groups.push({ ids: [...left.ids, ...right.ids], left, right });
  }
  const risk = (g: Cluster) =>
    variance(
      cov,
      normalize(mu.map((_, i) => (g.ids.includes(i) ? 1 / cov[i][i] : 0))),
    );
  function split({ left, right }: Cluster) {
    if (!left || !right) return;
    const fraction = risk(right) / (risk(left) + risk(right));
    left.ids.forEach((i) => (w[i] *= fraction));
    right.ids.forEach((i) => (w[i] *= 1 - fraction));
    split(left);
    split(right);
  }
  split(groups[0]);
  return w;
}

// Euclidean projection onto the long-only fully invested simplex.
function project(x: Vector) {
  const sorted = [...x].sort((a, b) => b - a);
  let total = 0,
    threshold = 0;
  sorted.forEach((v, i) => {
    total += v;
    if (v > (total - 1) / (i + 1)) threshold = (total - 1) / (i + 1);
  });
  return x.map((v) => Math.max(0, v - threshold));
}
export function allocate(e: Estimate, method: Method, reward = 0) {
  const { mu, cov } = e;
  let w = mu.map(() => 1 / mu.length);
  if (method === "Equal weight") return w;
  if (method === "Hierarchical parity") return hierarchical(e);
  if (method === "Risk parity") {
    for (let k = 0; k < 100; k++)
      for (let i = 0; i < w.length; i++) {
        const a = cov[i][i],
          b = dot(cov[i], w) - a * w[i];
        w[i] = (Math.sqrt(b * b + (4 * a) / w.length) - b) / (2 * a);
      }
    return normalize(w);
  }
  if (method === "Max Sharpe") {
    // With nonpositive expected returns a single best asset maximizes the ratio.
    if (Math.max(...mu) <= 0) {
      const ratios = mu.map((v, i) => v / Math.sqrt(cov[i][i]));
      return w.map((_, i) => Number(i === ratios.indexOf(Math.max(...ratios))));
    }
    // Minimize variance in rescaled coordinates via nonnegative coordinate descent.
    for (let k = 0; k < 160; k++)
      for (let i = 0; i < w.length; i++)
        w[i] = Math.max(0, w[i] + (mu[i] - dot(cov[i], w)) / cov[i][i]);
    return normalize(w);
  }
  const step = 1 / Math.max(...cov.map((row) => sum(row.map(Math.abs))));
  for (let k = 0; k < 250; k++) {
    const gradient = product(cov, w);
    w = project(w.map((v, i) => v - step * (gradient[i] - reward * mu[i])));
  }
  return w;
}

function summarize(returns: Vector) {
  let wealth = 1,
    peak = 1,
    dd = 0,
    duration = 0,
    longest = 0;
  const curve = returns.map((r) => {
    wealth *= 1 + r;
    peak = Math.max(peak, wealth);
    duration = wealth < peak ? duration + 1 : 0;
    longest = Math.max(duration, longest);
    dd = Math.min(dd, wealth / peak - 1);
    return wealth;
  });
  const avg = mean(returns),
    sd = Math.sqrt(mean(returns.map((r) => (r - avg) ** 2)));
  const downside = Math.sqrt(mean(returns.map((r) => Math.min(0, r) ** 2)));
  return {
    curve,
    total: wealth - 1,
    dd,
    longest,
    sharpe: sd ? (avg / sd) * Math.sqrt(252) : null,
    sortino: downside ? (avg / downside) * Math.sqrt(252) : null,
  };
}

export function walk(
  rows: Matrix,
  method: Method,
  bps: number,
  period = 20,
  window = 60,
) {
  let weights = rows[0].map(() => 0),
    turnover = 0;
  const net: Vector = [];
  for (let t = window; t < rows.length; t++) {
    let fee = 0;
    if ((t - window) % period === 0) {
      const target = allocate(estimate(rows.slice(t - window, t)), method);
      const traded = sum(target.map((v, i) => Math.abs(v - weights[i])));
      turnover += traded;
      fee = (traded * bps) / 10000;
      weights = target;
    }
    const r = dot(rows[t], weights);
    net.push((1 - fee) * (1 + r) - 1);
    weights = weights.map((w, i) => (w * (1 + rows[t][i])) / (1 + r));
  }
  return { ...summarize(net), turnover, net };
}

export function simulate(
  rows: Matrix,
  w: Vector,
  shock: number,
  paths = 10000,
) {
  let seed = 741;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  // Resample aligned five-session blocks jointly, preserving contemporaneous dependence.
  const history = rows.map((r) => dot(r, w));
  let recovered = 0,
    loss = 0;
  const end = Array.from({ length: paths }, () => {
    let value = 1 - shock,
      hit = value >= 1;
    for (let block = 0; block < 12; block++) {
      const start = Math.floor(random() * (history.length - 4));
      for (let j = 0; j < 5; j++) {
        value *= 1 + history[start + j];
        hit ||= value >= 1;
      }
    }
    if (hit) recovered++;
    if (value < 1) loss++;
    return value - 1;
  }).sort((a, b) => a - b);
  return {
    loss: loss / paths,
    recovery: recovered / paths,
    p05: end[Math.floor(paths * 0.05)],
    median: end[Math.floor(paths * 0.5)],
    p95: end[Math.floor(paths * 0.95)],
    tail: mean(end.slice(0, Math.ceil(paths * 0.05))),
  };
}

export function evaluate(
  rows: Matrix,
  method: Method,
  bps: number,
  shock: number,
  period: number,
) {
  const e = estimate(rows.slice(-60));
  const weights = allocate(e, method);
  const frontier = [0, 0.001, 0.003, 0.01, 0.03, 0.1, 0.3, 1, 3, 10].map(
    (reward) => {
      const w = allocate(e, "Minimum variance", reward);
      return {
        vol: Math.sqrt(252 * variance(e.cov, w)),
        annual: 252 * dot(w, e.mu),
        w,
      };
    },
  );
  return {
    weights,
    frontier,
    corr: e.corr,
    simulation: simulate(rows, weights, shock),
    strategy: walk(rows, method, bps, period),
    equal: walk(rows, "Equal weight", bps, period),
    first: summarize(rows.slice(60).map((row) => row[0])),
    sensitivity: [5, 20, 60].map((days) => [
      days,
      ...[0, 10, 50].map((cost) => walk(rows, method, cost, days).total),
    ]),
  };
}
