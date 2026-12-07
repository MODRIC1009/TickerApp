import { calculateRisk } from "./risk-engine";

export type DatedReturn = { date: string; value: number };

/** Walk forward with past observations only. No fitted thresholds or leverage
 * recommendations are produced by this diagnostic. */
export function validateRiskHistory(observations: DatedReturn[], window = 252) {
  if (!Number.isInteger(window) || window < 90) throw new Error("At least 90 training observations are required.");
  if (observations.length < window + 250) throw new Error("At least 250 held-out observations are required.");
  let previous = "";
  for (const row of observations) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date) || !Number.isFinite(Date.parse(row.date)) || new Date(row.date).toISOString().slice(0, 10) !== row.date || row.date <= previous || !Number.isFinite(row.value) || row.value <= -1) throw new Error("Returns require unique ascending valid dates and finite decimal values greater than -1.");
    previous = row.date;
  }
  const years = new Map<string, { observations: number; exceptions: number }>();
  const buckets = Array.from({ length: 5 }, (_, index) => ({ scoreFrom: index * 20, scoreTo: (index + 1) * 20, observations: 0, lossDays: 0, absoluteReturnSum: 0 }));
  let exceptions = 0;
  let priorException: boolean | null = null;
  const transitions = { n00: 0, n01: 0, n10: 0, n11: 0 };
  for (let i = window; i < observations.length; i++) {
    const training = observations.slice(i - window, i).map(row => row.value);
    const result = calculateRisk({ symbol: "HISTORICAL-RESEARCH", returns: training, historyDays: training.length });
    const actual = observations[i];
    const exception = actual.value < -result.metrics.var95!;
    if (exception) exceptions++;
    if (priorException !== null) transitions[`n${Number(priorException)}${Number(exception)}` as keyof typeof transitions]++;
    priorException = exception;
    const year = actual.date.slice(0, 4);
    const annual = years.get(year) ?? { observations: 0, exceptions: 0 };
    annual.observations++; annual.exceptions += Number(exception); years.set(year, annual);
    const bucket = buckets[Math.min(4, Math.floor(result.score / 20))];
    bucket.observations++; bucket.lossDays += Number(actual.value < 0); bucket.absoluteReturnSum += Math.abs(actual.value);
  }
  const count = observations.length - window;
  const rate = exceptions / count;
  // Wilson interval describes uncertainty, not independence or certification.
  const z = 1.959963984540054;
  const denominator = 1 + z * z / count;
  const center = (rate + z * z / (2 * count)) / denominator;
  const half = z * Math.sqrt(rate * (1 - rate) / count + z * z / (4 * count * count)) / denominator;
  return {
    trainingWindow: window, evaluationStart: observations[window].date, evaluationEnd: observations.at(-1)!.date,
    observations: count, var95Exceptions: exceptions, exceptionRate: rate,
    exceptionRateInterval95: [center - half, center + half], expectedExceptionRate: 0.05,
    nominalRateInsideInterval: center - half <= 0.05 && center + half >= 0.05,
    transitions, years: Object.fromEntries(years),
    scoreBuckets: buckets.map(b => ({ scoreFrom: b.scoreFrom, scoreTo: b.scoreTo, observations: b.observations, lossFrequency: b.observations ? b.lossDays / b.observations : null, meanAbsoluteReturn: b.observations ? b.absoluteReturnSum / b.observations : null })),
    calibrationStatus: "not-certified",
    limitations: ["Historical research returns may be revised; this is a chronological backtest, not a point-in-time data-vintage simulation.", "Score buckets lack issuer liquidity, market capitalization and a separate benchmark; they cannot calibrate the complete stock score or leverage.", "The binomial interval does not account for serial dependence; transition counts and annual results expose clustering.", "No parameters were fitted on the evaluation period. A passing interval is not proof of predictive accuracy."],
  };
}
