import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("./listing-references", () => ({ getListingReferences: vi.fn(async () => []) }));

const directoryGlobal = globalThis as typeof globalThis & {
  tickerPreferredDirectoryV1?: unknown;
};

beforeEach(() => {
  delete directoryGlobal.tickerPreferredDirectoryV1;
  vi.resetModules();
  vi.stubEnv("PUBLIC_DEMO_MODE", "0");
  vi.stubEnv("MARKET_DATA_PROVIDER", "twelve-data");
  vi.stubEnv("SEC_USER_AGENT", "");
  vi.stubEnv("SECURITY_DIRECTORY_PROVIDER", "");
});

afterEach(() => {
  delete directoryGlobal.tickerPreferredDirectoryV1;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

const records = [
  { symbol: "COST", name: "Costco Wholesale Corporation", exchange: "NASDAQ", mic_code: "XNGS", country: "United States", currency: "USD", type: "Common Stock" },
  { symbol: "7203", name: "Toyota Motor Corporation", exchange: "Tokyo", mic_code: "XTKS", country: "Japan", currency: "JPY", type: "Common Stock" },
];

it("enables worldwide discovery independently of public sample quotes", async () => {
  vi.stubEnv("PUBLIC_DEMO_MODE", "1");
  vi.stubEnv("MARKET_DATA_PROVIDER", "demo");
  vi.stubEnv("SECURITY_DIRECTORY_PROVIDER", "twelve-data");
  const apple = { ...records[0], symbol: "AAPL", name: "Apple Inc." };
  const fetch = vi.fn().mockResolvedValue(Response.json({ data: [...records, apple] }));
  vi.stubGlobal("fetch", fetch);
  const { getSecurityDirectory } = await import("./security-directory");
  const directory = await getSecurityDirectory();
  expect(directory.instruments.map(item => item.symbol)).toEqual(expect.arrayContaining(["COST:XNGS", "7203:XTKS", "AAPL"]));
  expect(directory.aliases?.["AAPL:XNGS"]).toBe("AAPL");
  expect(directory.source).toContain("Twelve Data");
  const { DemoMarketDataProvider } = await import("@tickerapp/market-data");
  const demo = new DemoMarketDataProvider();
  expect((await demo.getQuote("AAPL"))?.price).toBe(232.45);
  await expect(demo.getQuote("COST:XNGS")).rejects.toMatchObject({ code: "not_found" });
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("keeps the offline sample setup when the directory override is absent", async () => {
  vi.stubEnv("PUBLIC_DEMO_MODE", "1");
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const { getSecurityDirectory } = await import("./security-directory");
  expect((await getSecurityDirectory()).instruments).toHaveLength(4);
  expect(fetch).not.toHaveBeenCalled();
});

it("redirects the Canadian Microsoft link directly to the existing public Nasdaq sample", async () => {
  vi.stubEnv("PUBLIC_DEMO_MODE", "1");
  vi.stubEnv("SECURITY_DIRECTORY_PROVIDER", "twelve-data");
  const common = { ...records[0], symbol: "MSFT", name: "Microsoft Corporation Common Stock" };
  const receipt = { ...common, name: "Microsoft Corp.", exchange: "NEO", mic_code: "NEOE", currency: "CAD", country: "Canada", type: "Depositary Receipt" };
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ data: [receipt, common] })));
  const { getSecurityDirectory } = await import("./security-directory");
  const directory = await getSecurityDirectory();
  expect(directory.instruments.map(item => item.symbol)).toEqual(["MSFT"]);
  expect(directory.instruments[0].exchangeId).toBe("nasdaq");
  expect(directory.aliases?.["MSFT:NEOE"]).toBe("MSFT");
  expect(directory.aliases?.["MSFT:XNGS"]).toBe("MSFT");
});

it("discards incomplete records without losing the valid worldwide directory", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ data: [...records, null, { ...records[0], name: " " }, { ...records[0], symbol: "" }] })));
  const { getSecurityDirectory } = await import("./security-directory");
  const directory = await getSecurityDirectory();
  expect(directory.limitation).toBeUndefined();
  expect(directory.instruments).toHaveLength(2);
});

it("finishes a slow worldwide catalog download and shares it across searches", async () => {
  vi.useFakeTimers();
  // Model AbortSignal.timeout with the fake clock, including the old 30s cutoff.
  vi.spyOn(AbortSignal, "timeout").mockImplementation(milliseconds => {
    const controller = new AbortController();
    setTimeout(() => controller.abort(), milliseconds);
    return controller.signal;
  });
  const fetch = vi.fn((_url: string, options: RequestInit) => new Promise<Response>((resolve, reject) => {
    options.signal?.addEventListener("abort", () => reject(new Error("Timed out")), { once: true });
    setTimeout(() => resolve(Response.json({ data: records })), 35_000);
  }));
  vi.stubGlobal("fetch", fetch);
  const { getSecurityDirectory } = await import("./security-directory");
  const first = getSecurityDirectory();
  const concurrent = getSecurityDirectory();
  await vi.advanceTimersByTimeAsync(35_000);
  const directory = await first;
  expect(directory.limitation).toBeUndefined();
  expect(directory.instruments.map(item => item.symbol)).toEqual(expect.arrayContaining(["COST:XNGS", "7203:XTKS"]));
  expect(new Set(directory.instruments.map(item => item.exchangeId)).size).toBe(2);
  expect(await concurrent).toBe(directory);
  expect(await getSecurityDirectory()).toBe(directory);
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("keeps the previous global catalog when a refresh fails", async () => {
  vi.useFakeTimers();
  const fetch = vi.fn().mockResolvedValueOnce(Response.json({ data: records })).mockRejectedValueOnce(new Error("Offline"));
  vi.stubGlobal("fetch", fetch);
  const { getSecurityDirectory } = await import("./security-directory");
  const directory = await getSecurityDirectory();
  await vi.advanceTimersByTimeAsync(10_800_001);
  const stale = await getSecurityDirectory();
  expect(stale.instruments).toEqual(directory.instruments);
  expect(stale.limitation).toContain("previous directory");
  expect(fetch).toHaveBeenCalledTimes(2);
});
