import {
  createMarketDataService,
  type MarketDataService,
} from "@tickerapp/market-data";
import { join } from "node:path";
import { createLocalMarketCache } from "./local-market-cache";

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

    shared.tickerFreeMarketService =
      createMarketDataService({
        twelveDataApiKey:
          process.env.PUBLIC_DEMO_MODE === "1" ? undefined : process.env.TWELVE_DATA_API_KEY,
        defaultProviderId: providerId,
        twelveDataOptions: {
          ...createLocalMarketCache(join(process.cwd(), ".ticker-cache"), process.env.TWELVE_DATA_API_KEY ?? "demo"),
          quoteTtlMs: 15 * 60_000,
        },
        allowFallback: false,
      });
  }

  return shared.tickerFreeMarketService;
}
