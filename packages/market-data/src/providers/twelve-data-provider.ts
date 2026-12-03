import type {
  Exchange,
  Instrument,
  OHLCVBar,
  Quote,
} from "@tickerapp/shared";

import type {
  HistoricalPriceRequest,
  InstrumentSearchResult,
  MarketDataProvider,
  MarketDataProviderHealth,
} from "../index";

import { MarketDataError } from "../errors";
import {
  normalizeProviderInstrument,
} from "../instrument-normalizer";
import { GLOBAL_INSTRUMENTS } from "../instrument-catalog";
import { resolveExchange } from "../exchange-resolution";

function listingParams(value: string): Record<string, string> {
  const [symbol, exchange] = value.trim().toUpperCase().split(":");
  return { symbol, ...(exchange ? (/^[A-Z0-9]{4}$/.test(exchange) ? { mic_code: exchange } : { exchange }) : {}) };
}

interface TwelveDataResponse {
  code?: number;
  status?: string;
  message?: string;
}

interface TwelveDataQuoteResponse
  extends TwelveDataResponse {
  symbol?: string;
  name?: string;
  exchange?: string;
  mic_code?: string;
  country?: string;
  currency?: string;
  datetime?: string;
  timestamp?: number;
  open?: string;
  high?: string;
  low?: string;
  close?: string;
  volume?: string;
  previous_close?: string;
  change?: string;
  percent_change?: string;
  market_cap?: string;
}

interface TwelveDataTimeSeriesResponse
  extends TwelveDataResponse {
  meta?: {
    symbol?: string;
    name?: string;
    exchange?: string;
    mic_code?: string;
    currency?: string;
    type?: string;
  };
  values?: Array<{
    datetime: string;
    open: string;
    high: string;
    low: string;
    close: string;
    volume?: string;
  }>;
}

interface TwelveDataSymbolSearchResponse
  extends TwelveDataResponse {
  data?: Array<{
    symbol: string;
    instrument_name?: string;
    exchange?: string;
    mic_code?: string;
    exchange_timezone?: string;
    country?: string;
    currency?: string;
    instrument_type?: string;
  }>;
}

export interface TwelveDataProviderOptions {
  apiKey: string;
  baseUrl?: string;
  storage?: { get(key: string): Promise<{ value: unknown; expiresAt: number } | undefined>; set(key: string, entry: { value: unknown; expiresAt: number }): Promise<void> };
  beforeRequest?: (endpoint: string) => Promise<void>;
  quoteTtlMs?: number;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const SEARCH_CACHE_TTL_MS = 5 * 60_000;
const QUOTE_CACHE_TTL_MS = 60_000;
const HISTORICAL_CACHE_TTL_MS = 6 * 60 * 60_000;
const STALE_CACHE_MAX_AGE_MS = 24 * 60 * 60_000;
const MAX_CACHE_ENTRIES = 2000;

export class TwelveDataProvider
  implements MarketDataProvider
{
  readonly id = "twelve-data";
  readonly name = "Twelve Data";

  readonly capabilities = {
    searchInstruments: true,
    instrumentDetails: true,
    quotes: true,
    historicalPrices: true,
    exchanges: false,
  };

  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly cache = new Map<
    string,
    CacheEntry<unknown>
  >();
  private readonly inFlight = new Map<
    string,
    Promise<unknown>
  >();
  private rateLimitedUntil = 0;

  private canonicalSymbol(value: string): string {
    const symbol = value.trim().toUpperCase();
    // Only aliases whose primary listing is explicitly known. Never collapse
    // arbitrary exchange suffixes or the same ticker on foreign markets.
    const aliases: Record<string, string> = { AAPL: "AAPL:XNGS", NVDA: "NVDA:XNGS", MSFT: "MSFT:XNGS" };
    return aliases[symbol] ?? symbol;
  }

  constructor(
    private readonly options: TwelveDataProviderOptions,
  ) {
    if (!options.apiKey.trim()) {
      throw new Error(
        "Twelve Data API key is required.",
      );
    }

    this.apiKey = options.apiKey.trim();
    this.baseUrl =
      options.baseUrl ??
      "https://api.twelvedata.com";
  }

  private async request<T extends TwelveDataResponse>(
    endpoint: string,
    params: Record<string, string>,
  ): Promise<T> {
    await this.options.beforeRequest?.(endpoint);
    const url = new URL(
      endpoint,
      this.baseUrl,
    );

    for (const [key, value] of Object.entries(
      params,
    )) {
      url.searchParams.set(key, value);
    }

    url.searchParams.set(
      "apikey",
      this.apiKey,
    );

    let response: Response;

    try {
      response = await fetch(url, {
        headers: {
          Accept: "application/json",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
    } catch (error) {
      throw new MarketDataError(
        "provider_unavailable",
        "Twelve Data API is unreachable.",
        {
          providerId: this.id,
          cause: error,
        },
      );
    }

    if (response.status === 429) {
      this.rateLimitedUntil = Math.max(
        this.rateLimitedUntil,
        Date.now() + this.retryDelay(response.headers.get("Retry-After")),
      );

      throw new MarketDataError(
        "rate_limited",
        "Twelve Data API quota exceeded. Cached market data will be used when available. Minute quotas reset each minute; daily quotas reset at midnight UTC.",
        {
          providerId: this.id,
        },
      );
    }

    if (!response.ok) {
      throw new MarketDataError(
        "provider_error",
        `Twelve Data request failed with HTTP ${response.status}.`,
        {
          providerId: this.id,
        },
      );
    }

    const data =
      (await response.json()) as T;

    if (data.status === "error") {
      if (data.code === 429) {
        const daily = /daily|per day|a day/i.test(data.message ?? "");
        const now = new Date();
        const reset = daily
          ? Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)
          : Date.now() + 61_000;
        this.rateLimitedUntil = Math.max(this.rateLimitedUntil, reset);
        throw new MarketDataError("rate_limited", data.message ?? "Twelve Data quota exceeded.", { providerId: this.id });
      }
      throw new MarketDataError(
        "provider_error",
        data.message ??
          "Twelve Data returned an API error.",
        {
          providerId: this.id,
        },
      );
    }

    return data;
  }

  private async cachedRequest<T extends TwelveDataResponse>(
    cacheKey: string,
    ttlMs: number,
    endpoint: string,
    params: Record<string, string>,
  ): Promise<T> {
    const now = Date.now();
    const saved = this.cache.get(cacheKey) ?? await this.options.storage?.get(cacheKey).catch(() => undefined);
    const cached = saved as
      | CacheEntry<T>
      | undefined;

    if (
      cached &&
      cached.expiresAt > now
    ) {
      return cached.value;
    }

    if (
      this.rateLimitedUntil > now
    ) {
      if (
        cached &&
        now - cached.expiresAt <=
          STALE_CACHE_MAX_AGE_MS
      ) {
        return cached.value;
      }

      throw new MarketDataError(
        "rate_limited",
        "Twelve Data API is temporarily rate limited. Please retry after the provider quota resets.",
        {
          providerId: this.id,
        },
      );
    }

    const existing = this.inFlight.get(
      cacheKey,
    );

    if (existing) {
      return existing as Promise<T>;
    }

    const request = this.request<T>(
      endpoint,
      params,
    )
      .then(async (value) => {
        // A concurrent success must not erase a quota cooldown.
        if (this.cache.size >= MAX_CACHE_ENTRIES) {
          const oldest = this.cache.keys().next().value;
          if (oldest !== undefined) this.cache.delete(oldest);
        }
        this.cache.set(cacheKey, {
          value,
          expiresAt:
            Date.now() + ttlMs,
        });
        await this.options.storage?.set(cacheKey, { value, expiresAt: Date.now() + ttlMs }).catch(() => undefined);
        return value;
      })
      .catch((error) => {
        if (
          error instanceof MarketDataError &&
          ["rate_limited", "provider_unavailable", "provider_error"].includes(error.code) &&
          cached &&
          Date.now() - cached.expiresAt <=
            STALE_CACHE_MAX_AGE_MS
        ) {
          return cached.value;
        }

        throw error;
      })
      .finally(() => {
        this.inFlight.delete(cacheKey);
      });

    this.inFlight.set(cacheKey, request);
    return request;
  }

  async searchInstruments(
    query: string,
  ): Promise<InstrumentSearchResult[]> {
    const normalizedQuery =
      query.trim();

    if (!normalizedQuery) {
      return [];
    }

    const response =
      await this.cachedRequest<TwelveDataSymbolSearchResponse>(
        `search:${normalizedQuery.toUpperCase()}`,
        SEARCH_CACHE_TTL_MS,
        "/symbol_search",
        {
          symbol: normalizedQuery,
          outputsize: "30",
        },
      );

    const results = (response.data ?? []).map(
      (item) => ({
        instrument:
          normalizeProviderInstrument(
            this.id,
            {
              symbol: item.symbol,
              name:
                item.instrument_name,
              exchange:
                item.exchange,
              micCode:
                item.mic_code,
              countryCode:
                item.country,
              currency:
                item.currency,
              instrumentType:
                item.instrument_type,
            },
          ),
      }),
    );

    const seen = new Set<string>();
    const normalizedResults =
      results.filter((result) => {
        const instrument = result.instrument;
        const key = [
          instrument.symbol,
          instrument.exchangeId,
          instrument.countryCode,
          instrument.currency,
          instrument.assetClass,
        ].join("|");

        if (seen.has(key)) {
          return false;
        }

        seen.add(key);
        return true;
      });

    if (normalizedResults.length > 0) {
      return normalizedResults;
    }

    const catalogQuery =
      normalizedQuery.toLowerCase();

    return GLOBAL_INSTRUMENTS
      .filter((instrument) =>
        instrument.symbol
          .toLowerCase()
          .includes(catalogQuery) ||
        instrument.name
          .toLowerCase()
          .includes(catalogQuery),
      )
      .map((instrument) => ({
        instrument,
        score:
          instrument.symbol.toLowerCase() ===
          catalogQuery
            ? 1
            : 0.5,
      }));
  }

  async getInstrument(
    symbol: string,
  ): Promise<Instrument | null> {
    const normalizedSymbol =
      symbol.trim().toUpperCase();
    const [ticker, listing] = normalizedSymbol.split(":");
    const listingExchange = listing ? resolveExchange(listing).exchangeId : undefined;

    const catalogInstrument =
      GLOBAL_INSTRUMENTS.find(
        (instrument) =>
          instrument.symbol.toUpperCase() ===
          ticker && (!listing || instrument.exchangeId === listingExchange),
      );

    if (catalogInstrument) {
      return listing ? { ...catalogInstrument, symbol: normalizedSymbol } : catalogInstrument;
    }

    const results =
      await this.searchInstruments(
        ticker,
      );

    const match = results.find(
        (result) =>
          result.instrument.symbol.toUpperCase() ===
          ticker && (!listing || result.instrument.metadata?.source?.providerExchangeId?.toUpperCase() === listing || (listingExchange !== "unknown" && result.instrument.exchangeId === listingExchange)),
      )?.instrument;
    return match ? (listing ? { ...match, symbol: normalizedSymbol } : match) : null;
  }

  async getQuote(
    symbol: string,
  ): Promise<Quote | null> {
    const normalizedSymbol = this.canonicalSymbol(symbol);

    const response =
      await this.cachedRequest<TwelveDataQuoteResponse>(
        `quote:${normalizedSymbol}`,
        this.options.quoteTtlMs ?? QUOTE_CACHE_TTL_MS,
        "/quote",
        {
          ...listingParams(normalizedSymbol),
        },
      );

    if (
      !response.symbol ||
      response.close === undefined
    ) {
      return null;
    }

    const price =
      this.toNumber(response.close);

    if (price === null) {
      return null;
    }

    return {
      symbol: response.symbol,
      ...(response.currency ? { currency: response.currency } : {}),
      price,
      change:
        this.toNumber(
          response.change,
        ) ?? 0,
      changePercent:
        this.toNumber(
          response.percent_change,
        ) ?? 0,
      volume:
        this.toNumber(
          response.volume,
        ) ?? 0,
      marketCap:
        this.toNumber(
          response.market_cap,
        ) ?? undefined,
      timestamp: this.toTimestamp(
        response.timestamp,
        response.datetime,
      ),
    };
  }

  async getHistoricalPrices(
    request: HistoricalPriceRequest,
  ): Promise<OHLCVBar[]> {
    request = { ...request, symbol: this.canonicalSymbol(request.symbol) };
    const lastKey = `last-history:${request.symbol}:${request.interval}:${request.outputSize ?? ""}`;
    let response: TwelveDataTimeSeriesResponse;
    try {
      response =
      await this.cachedRequest<TwelveDataTimeSeriesResponse>(
        `history:${request.symbol.trim().toUpperCase()}:${request.startDate}:${request.endDate}:${request.interval}:${request.outputSize ?? ""}`,
        HISTORICAL_CACHE_TTL_MS,
        "/time_series",
        {
          ...listingParams(request.symbol),
          interval:
            this.mapInterval(
              request.interval,
            ),
          start_date:
            request.startDate,
          end_date:
            request.endDate,
          order: "ASC",
          timezone: "UTC",
          adjust: "splits",
          outputsize: String(request.outputSize ?? 5000),
          ...(request.outputSize !== undefined
            ? {
                outputsize: String(
                  request.outputSize,
                ),
              }
            : {}),
        },
      );
      const entry = { value: response, expiresAt: Date.now() };
      this.cache.set(lastKey, entry);
      await this.options.storage?.set(lastKey, entry).catch(() => undefined);
    } catch (error) {
      const previous = this.cache.get(lastKey) ?? await this.options.storage?.get(lastKey).catch(() => undefined);
      if (!(error instanceof MarketDataError) || !["rate_limited", "provider_unavailable", "provider_error"].includes(error.code) || !previous || Date.now() - previous.expiresAt > STALE_CACHE_MAX_AGE_MS) throw error;
      response = previous.value as TwelveDataTimeSeriesResponse;
    }

    return (response.values ?? [])
      .filter(bar => bar.datetime.slice(0, 10) >= request.startDate.slice(0, 10) && bar.datetime.slice(0, 10) <= request.endDate.slice(0, 10))
      .map((bar) => {
        const open =
          this.toNumber(bar.open);
        const high =
          this.toNumber(bar.high);
        const low =
          this.toNumber(bar.low);
        const close =
          this.toNumber(bar.close);
        const volume =
          this.toNumber(bar.volume);

        if (
          open === null ||
          high === null ||
          low === null ||
          close === null
        ) {
          return null;
        }

        const timestamp =
          new Date(bar.datetime);

        if (
          Number.isNaN(
            timestamp.getTime(),
          )
        ) {
          return null;
        }

        return {
          timestamp:
            timestamp.toISOString(),
          open,
          high,
          low,
          close,
          volume: volume ?? 0,
        };
      })
      .filter(
        (
          bar,
        ): bar is OHLCVBar =>
          bar !== null,
      );
  }

  async healthCheck(): Promise<MarketDataProviderHealth> {
    try {
      await this.getQuote("AAPL");

      return {
        status: "healthy",
        checkedAt:
          new Date().toISOString(),
        message:
          "Twelve Data API is reachable.",
      };
    } catch (error) {
      return {
        status: "unavailable",
        checkedAt:
          new Date().toISOString(),
        message:
          error instanceof Error
            ? error.message
            : "Twelve Data API health check failed.",
      };
    }
  }

  async getCompanyProfile(symbol: string) {
    const response = await this.cachedRequest<TwelveDataResponse & { name?: string; description?: string; sector?: string; industry?: string; website?: string }>(
      `profile:${symbol.trim().toUpperCase()}`, 86_400_000, "/profile", listingParams(symbol),
    );
    if (!response.description?.trim()) throw new MarketDataError("not_found", "No company description is available for this listing.", { providerId: this.id });
    return { name: response.name ?? symbol, description: response.description, sector: response.sector, industry: response.industry, website: response.website };
  }

  async listExchanges(): Promise<Exchange[]> {
    throw new Error(
      "Twelve Data exchange listing is not implemented yet.",
    );
  }

  private mapInterval(
    interval: HistoricalPriceRequest["interval"],
  ): string {
    switch (interval) {
      case "1d":
        return "1day";
      case "1h":
        return "1h";
      case "15m":
        return "15min";
      case "5m":
        return "5min";
    }
  }

  private retryDelay(value: string | null): number {
    if (!value) return 61_000;
    const seconds = Number(value);
    const delay = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(value) - Date.now();
    return Number.isFinite(delay) && delay > 0 ? Math.min(delay, 86_400_000) : 61_000;
  }

  private toNumber(
    value?: string,
  ): number | null {
    if (
      value === undefined ||
      value === ""
    ) {
      return null;
    }

    const parsed = Number(value);

    return Number.isFinite(parsed)
      ? parsed
      : null;
  }

  private toTimestamp(
    unixTimestamp?: number,
    datetime?: string,
  ): string {
    if (
      unixTimestamp !== undefined
    ) {
      const timestamp = new Date(
        unixTimestamp * 1000,
      );

      if (
        !Number.isNaN(
          timestamp.getTime(),
        )
      ) {
        return timestamp.toISOString();
      }
    }

    if (datetime) {
      const timestamp = new Date(
        datetime,
      );

      if (
        !Number.isNaN(
          timestamp.getTime(),
        )
      ) {
        return timestamp.toISOString();
      }
    }

    return new Date().toISOString();
  }
}
