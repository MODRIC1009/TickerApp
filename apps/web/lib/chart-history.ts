import type { OHLCVBar } from "@tickerapp/shared";

/** Select actual observations, never synthesize or substitute a different range. */
export function selectChartHistory(bars: OHLCVBar[], days: number): OHLCVBar[] {
  const unique = new Map<number, OHLCVBar>();
  for (const bar of bars) {
    const time = Date.parse(bar.timestamp);
    if (!Number.isFinite(time) || ![bar.open, bar.high, bar.low, bar.close].every(value => Number.isFinite(value) && value > 0)) continue;
    if (bar.high < Math.max(bar.open, bar.close, bar.low) || bar.low > Math.min(bar.open, bar.close)) continue;
    unique.set(time, bar);
  }
  const ordered = [...unique.entries()].sort(([a], [b]) => a - b);
  if (!ordered.length) return [];
  // End ranges at the latest observed session, including when markets are closed
  // or the provider is returning a dated cached series.
  const cutoff = ordered[ordered.length - 1][0] - days * 86_400_000;
  return ordered.filter(([time]) => time >= cutoff).map(([, bar]) => bar);
}
