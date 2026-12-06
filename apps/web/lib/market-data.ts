import {
  createMarketDataService,
  type MarketDataService,
} from "@tickerapp/market-data";
import { join } from "node:path";
import { createLocalMarketCache } from "./local-market-cache";
import { MarketDataError } from "@tickerapp/market-data";
import { reserveSharedMarketRequest, sharedMarketStorage, sharedStoreConfig } from "./shared-store";

const shared = globalThis as typeof globalThis & { tickerFreeMarketService?: MarketDataService };

function getEnvironmentProvider(): string {
  if (process.env.PUBLIC_DEMO_MODE === "1") return "demo";
  const configuredProvider =
    process.env.MARKET_DATA_PROVIDER?.trim();

  if (configuredProvider) {
    return configuredProvider;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "MARKET_DATA_PROVIDER must be configured in production.",
    );
  }

  return "demo";
}

export function getMarketDataService(): MarketDataService {
  if (!shared.tickerFreeMarketService) {
    const providerId =
      getEnvironmentProvider();

    if (
      providerId === "twelve-data" &&
      !process.env.TWELVE_DATA_API_KEY?.trim()
    ) {
      throw new Error(
        "TWELVE_DATA_API_KEY must be configured when MARKET_DATA_PROVIDER=twelve-data.",
      );
    }

    const account = process.env.TWELVE_DATA_API_KEY ?? "demo";
    const cacheOptions = sharedStoreConfig() ? {
      storage: sharedMarketStorage(account),
      async beforeRequest(endpoint: string) {
        if (endpoint === "/profile") throw new MarketDataError("provider_unavailable", "Company profiles require additional provider entitlement.");
        try {
          if (!await reserveSharedMarketRequest(account)) throw new Error("quota");
        } catch {
          throw new MarketDataError("rate_limited", "Shared provider budget is unavailable or exhausted. Saved data is used when available.");
        }
      },
    } : createLocalMarketCache(join(process.cwd(), ".ticker-cache"), account);
    if (providerId !== "demo" && process.env.REQUIRE_SHARED_STORE === "1" && !sharedStoreConfig()) {
      throw new Error("Shared storage is required for live provider requests.");
    }
    shared.tickerFreeMarketService =
      createMarketDataService({
        twelveDataApiKey:
          process.env.PUBLIC_DEMO_MODE === "1" ? undefined : process.env.TWELVE_DATA_API_KEY,
        defaultProviderId: providerId,
        twelveDataOptions: {
          ...cacheOptions,
          quoteTtlMs: 15 * 60_000,
        },
        allowFallback: false,
      });
  }

  return shared.tickerFreeMarketService;
}
