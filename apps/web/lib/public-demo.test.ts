import { afterEach, expect, it, vi } from "vitest";
import { getAIConfig } from "./ai-config";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetModules(); delete (globalThis as { tickerFreeMarketService?: unknown }).tickerFreeMarketService; });

it("ignores paid-capable AI credentials in public demo mode", () => {
  expect(getAIConfig({ PUBLIC_DEMO_MODE: "1", AI_PROVIDER: "external", AI_API_KEY: "must-not-use", AI_BASE_URL: "https://example.com", AI_MODEL: "model" })).toMatchObject({ providerId: "demo-ai", apiKey: "", baseUrl: "" });
});

it("public data and directory stay offline even with a configured Twelve Data key", async () => {
  vi.stubEnv("PUBLIC_DEMO_MODE", "1"); vi.stubEnv("MARKET_DATA_PROVIDER", "twelve-data"); vi.stubEnv("TWELVE_DATA_API_KEY", "must-not-use");
  delete (globalThis as { tickerFreeMarketService?: unknown }).tickerFreeMarketService;
  const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
  const { getMarketDataService } = await import("./market-data");
  const { getSecurityDirectory } = await import("./security-directory");
  const service = getMarketDataService();
  expect(service.getDefaultProvider().id).toBe("demo");
  expect(await service.getQuote("AAPL")).toBeTruthy();
  await expect(service.getQuote("AAPL", "twelve-data")).rejects.toThrow();
  expect((await getSecurityDirectory()).instruments).toHaveLength(4);
  expect(fetch).not.toHaveBeenCalled();
});
