import {
  calculateRisk,
  type RiskEngineInput,
  type RiskEngineResult,
} from "@tickerapp/analytics";
import type { OHLCVBar } from "@tickerapp/shared";

import { getMarketDataService } from "@/lib/market-data";

export type RiskDataProvenance = {
  providerId: string;
  providerName: string;
  quoteTimestamp: string | null;
  historyStartDate: string;
  historyEndDate: string;
  historyBars: number;
  benchmarkSymbol: string | null;
  benchmarkBars: number;
  limitations?: string[];
};

export type RiskAnalysis = {
  result: RiskEngineResult;
  provenance: RiskDataProvenance;
};

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function getHistoryDates(): {
  startDate: string;
  endDate: string;
} {
  const end = new Date();

  const start = new Date(end);
  start.setUTCDate(
    start.getUTCDate() - 365,
  );

  return {
    startDate: formatDate(start),
    endDate: formatDate(end),
  };
}

function calculateReturns(
  bars: OHLCVBar[],
): number[] {
  const sortedBars = [...bars].sort(
    (left, right) =>
      new Date(left.timestamp).getTime() -
      new Date(right.timestamp).getTime(),
  );

  const returns: number[] = [];

  for (
    let index = 1;
    index < sortedBars.length;
    index += 1
  ) {
    const previousClose =
      sortedBars[index - 1]?.close;

    const currentClose =
      sortedBars[index]?.close;

    if (
      !Number.isFinite(previousClose) ||
      !Number.isFinite(currentClose) ||
      previousClose <= 0 ||
      currentClose <= 0
    ) {
      continue;
    }

    const dailyReturn =
      currentClose / previousClose - 1;

    if (Number.isFinite(dailyReturn)) {
      returns.push(dailyReturn);
    }
  }

  return returns;
}

/** Daily statistics must not annualize returns across long missing-data gaps.
 * Use the longest contiguous segment; ties prefer the most recent segment. */
export function continuousDailyHistory(bars: OHLCVBar[]): OHLCVBar[] {
  const seen = new Set<string>();
  for (const bar of bars) {
    const date = bar.timestamp.slice(0, 10);
    const time = Date.parse(bar.timestamp);
    if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== date ||
      !Number.isFinite(bar.close) || bar.close <= 0 || seen.has(date)) {
      throw new Error("Daily history contains an invalid price, date, or duplicate trading session.");
    }
    seen.add(date);
  }
  const sorted = [...bars].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  let best: OHLCVBar[] = [];
  let segment: OHLCVBar[] = [];
  for (const bar of sorted) {
    const previous = segment.at(-1);
    if (previous && Date.parse(bar.timestamp.slice(0, 10)) - Date.parse(previous.timestamp.slice(0, 10)) > 4 * 86_400_000) segment = [];
    segment.push(bar);
    if (segment.length >= best.length) best = [...segment];
  }
  return best;
}

function getBenchmarkSymbol(
  countryCode?: string,
): string | null {
  switch (countryCode?.toUpperCase()) {
    case "US":
      return "SPY";

    default:
      return null;
  }
}

// Match both endpoints of each return period. Matching only array lengths
// silently compares different trading sessions when either series has gaps.
export function alignBenchmarkReturns(asset: OHLCVBar[], benchmark: OHLCVBar[]) {
  function periods(bars: OHLCVBar[]) {
    const sorted = [...bars].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
    const result = new Map<string, number>();
    for (let i = 1; i < sorted.length; i++) {
      const previous = sorted[i - 1];
      const current = sorted[i];
      if (previous.close > 0 && current.close > 0 && Number.isFinite(previous.close) && Number.isFinite(current.close)) {
        result.set(`${previous.timestamp.slice(0, 10)}:${current.timestamp.slice(0, 10)}`, current.close / previous.close - 1);
      }
    }
    return result;
  }
  const reference = periods(benchmark);
  const assetReturns: number[] = [];
  const benchmarkReturns: number[] = [];
  for (const [period, value] of periods(asset)) {
    const other = reference.get(period);
    if (other !== undefined) { assetReturns.push(value); benchmarkReturns.push(other); }
  }
  return { assetReturns, benchmarkReturns };
}

export async function getRiskAnalysis(
  symbol: string,
): Promise<RiskAnalysis> {
  const normalizedSymbol =
    symbol.trim().toUpperCase();

  if (!normalizedSymbol) {
    throw new Error(
      "A valid symbol is required.",
    );
  }

  const marketDataService =
    getMarketDataService();

  const providerStatus =
    marketDataService.getProviderStatus();

  const {
    startDate,
    endDate,
  } = getHistoryDates();

  const instrument =
    await marketDataService.getInstrument(
      normalizedSymbol,
    ).catch(() => null);

  const [quote, rawHistory] =
    await Promise.all([
      marketDataService.getQuote(
        normalizedSymbol,
      ).catch(() => null),
      marketDataService.getHistoricalPrices({
        symbol: normalizedSymbol,
        interval: "1d",
        startDate,
        endDate,
      }),
    ]);

  const history = continuousDailyHistory(rawHistory);
  if (history.length < 21) {
    throw new Error(
      `Insufficient historical data is available for "${normalizedSymbol}" to calculate quantitative risk reliably.`,
    );
  }

  const returns =
    calculateReturns(history);

  if (returns.length < 20) {
    throw new Error(
      `Insufficient valid price history is available for "${normalizedSymbol}" to calculate quantitative risk reliably.`,
    );
  }

  let benchmarkSymbol =
    getBenchmarkSymbol(
      instrument?.countryCode,
    );

  let benchmarkBars: OHLCVBar[] = [];

  if (benchmarkSymbol) {
    try {
      benchmarkBars = continuousDailyHistory(
        await marketDataService.getHistoricalPrices({
          symbol: benchmarkSymbol,
          interval: "1d",
          startDate,
          endDate,
        }));
    } catch {
      benchmarkSymbol = null;
      benchmarkBars = [];
    }
  }

  const { assetReturns, benchmarkReturns } = alignBenchmarkReturns(history, benchmarkBars);

  const volumeUsd =
    quote && instrument?.currency === "USD" && Number.isFinite(quote.price) &&
    Number.isFinite(quote.volume)
      ? quote.price * quote.volume
      : null;

  const input: RiskEngineInput = {
    symbol: normalizedSymbol,
    marketCap:
      quote?.marketCap ?? null,
    volume:
      quote?.volume ?? null,
    volumeUsd,
    beta: null,
    returns,
    benchmarkAssetReturns: assetReturns,
    benchmarkReturns:
      benchmarkReturns.length >= 20
        ? benchmarkReturns
        : null,
    currentPrice: quote?.price ?? null,
    previousPeakPrice: null,
    historyDays: history.length,
  };

  const result =
    calculateRisk(input);

  return {
    result,
    provenance: {
      providerId:
        providerStatus.providerId,
      providerName:
        providerStatus.providerName,
      quoteTimestamp:
        quote?.timestamp ?? null,
      historyStartDate: history.map(bar => bar.timestamp.slice(0, 10)).sort()[0],
      historyEndDate: history.map(bar => bar.timestamp.slice(0, 10)).sort().at(-1)!,
      limitations: ["Historical measurements use the observations shown below. Quotes may be cached for up to 15 minutes, or older during provider outages.", "Risk scores are heuristic and have not been empirically calibrated to future loss probabilities.", ...(history.length < rawHistory.length ? [`Used ${history.length} of ${rawHistory.length} bars from the longest continuous segment; gaps exceeding four calendar days are excluded.`] : []), ...(!quote ? ["Quote unavailable: price, market-cap and liquidity inputs are missing. Historical risk remains available with reduced data coverage."] : [])],
      historyBars: history.length,
      benchmarkSymbol,
      benchmarkBars:
        benchmarkBars.length,
    },
  };
}
