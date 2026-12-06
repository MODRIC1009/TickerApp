import { covariance, standardDeviation } from "./statistics";

export type PortfolioRiskAsset = { symbol: string; marketValue: number; prices: { timestamp: string; close: number }[] };
export type PortfolioRiskResult = {
  symbols: string[]; weights: number[]; observations: number;
  startDate: string; endDate: string; annualizedVolatility: number;
  maxDrawdown: number; var95: number; cvar95: number;
  concentration: number; effectiveHoldings: number;
  correlations: (number | null)[][];
};

/** Long-only constant current-value weights; caller must supply one currency. */
export function calculatePortfolioRisk(assets: PortfolioRiskAsset[]): PortfolioRiskResult {
  if (!assets.length || assets.length > 30) throw new Error("Portfolio risk requires 1–30 holdings.");
  if (new Set(assets.map(asset => asset.symbol)).size !== assets.length) throw new Error("Duplicate portfolio securities are not allowed.");
  if (assets.some(asset => !Number.isFinite(asset.marketValue) || asset.marketValue <= 0)) throw new Error("Every holding needs a positive verified market value.");
  const total = assets.reduce((sum, asset) => sum + asset.marketValue, 0);
  if (!Number.isFinite(total)) throw new Error("Portfolio market value is too large.");
  const weights = assets.map(asset => asset.marketValue / total);
  const periods = assets.map(asset => {
    const sorted = asset.prices.map(point => {
      const time = Date.parse(point.timestamp);
      if (!Number.isFinite(time) || !Number.isFinite(point.close) || point.close <= 0) throw new Error("Price histories must contain unique dated positive observations.");
      return { timestamp: new Date(time).toISOString().slice(0, 10), close: point.close };
    }).sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    const returns = new Map<string, number>();
    for (let i = 1; i < sorted.length; i++) {
      const a = sorted[i - 1], b = sorted[i];
      if (!Number.isFinite(Date.parse(a.timestamp)) || !Number.isFinite(Date.parse(b.timestamp)) || Date.parse(b.timestamp) <= Date.parse(a.timestamp) || !Number.isFinite(a.close) || !Number.isFinite(b.close) || a.close <= 0 || b.close <= 0) throw new Error("Price histories must contain unique dated positive observations.");
      const value = b.close / a.close - 1;
      if (!Number.isFinite(value)) throw new Error("Invalid portfolio return.");
      returns.set(`${a.timestamp.slice(0, 10)}|${b.timestamp.slice(0, 10)}`, value);
    }
    return returns;
  });
  const matching = [...periods[0].keys()].filter(key => periods.every(series => series.has(key))).sort();
  // Never compound across dropped intervals, or annualize long missing periods
  // as single trading days. Use the longest continuous daily-data segment.
  let common: string[] = [], segment: string[] = [];
  for (const key of matching) {
    const [start, end] = key.split("|");
    if (Date.parse(end) - Date.parse(start) > 4 * 86_400_000) { segment = []; continue; }
    if (segment.length && segment.at(-1)!.split("|")[1] !== start) segment = [];
    segment.push(key);
    if (segment.length >= common.length) common = [...segment];
  }
  if (common.length < 20) throw new Error("At least 20 matching consecutive daily return periods across all holdings are required.");
  const series = periods.map(item => common.map(key => item.get(key)!));
  const combined = common.map((_, i) => series.reduce((sum, returns, j) => sum + weights[j] * returns[i], 0));
  const deviations = series.map(values => standardDeviation(values));
  const correlations = series.map((a, i) => series.map((b, j) => deviations[i] === 0 || deviations[j] === 0 ? null : Math.max(-1, Math.min(1, covariance(a, b) / (deviations[i] * deviations[j])))));
  let equity = 1, peak = 1, maxDrawdown = 0;
  for (const value of combined) { equity *= 1 + value; peak = Math.max(peak, equity); maxDrawdown = Math.max(maxDrawdown, 1 - equity / peak); }
  const losses = combined.map(value => -value).sort((a, b) => b - a);
  const tailCount = Math.max(1, Math.ceil(losses.length * 0.05));
  const concentration = weights.reduce((sum, weight) => sum + weight * weight, 0);
  return { symbols: assets.map(asset => asset.symbol), weights, observations: common.length,
    startDate: common[0].split("|")[0], endDate: common.at(-1)!.split("|")[1],
    annualizedVolatility: standardDeviation(combined) * Math.sqrt(252), maxDrawdown,
    var95: Math.max(0, losses[tailCount - 1]), cvar95: Math.max(0, losses.slice(0, tailCount).reduce((sum, loss) => sum + loss, 0) / tailCount),
    concentration, effectiveHoldings: 1 / concentration, correlations };
}
