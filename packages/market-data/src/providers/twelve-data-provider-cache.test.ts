import { afterEach, describe, expect, it, vi } from "vitest";

import { TwelveDataProvider } from "./twelve-data-provider";

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("Twelve Data quota handling", () => {
  it("shares known primary aliases and restores persisted quotes during an outage", async () => {
    const entries = new Map<string, { value: unknown; expiresAt: number }>();
    const storage = { get: async (key: string) => entries.get(key), set: async (key: string, value: { value: unknown; expiresAt: number }) => { entries.set(key, value); } };
    let now = Date.now(); vi.spyOn(Date, "now").mockImplementation(() => now);
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ symbol: "NVDA", close: "150" })));
    vi.stubGlobal("fetch", fetchMock);
    const first = new TwelveDataProvider({ apiKey: "test", storage });
    await first.getQuote("NVDA"); await first.getQuote("NVDA:XNGS");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    now += 61_000; fetchMock.mockRejectedValue(new Error("offline"));
    expect(await new TwelveDataProvider({ apiKey: "test", storage }).getQuote("NVDA:XNGS")).toMatchObject({ price: 150 });
  });
  it("reuses overlapping saved history after the date window changes", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ values: [
      { datetime: "2026-01-01", open: "100", high: "100", low: "100", close: "100" },
      { datetime: "2026-01-02", open: "101", high: "101", low: "101", close: "101" },
    ] }))).mockRejectedValue(new Error("offline"));
    vi.stubGlobal("fetch", fetchMock);
    const provider = new TwelveDataProvider({ apiKey: "test" });
    await provider.getHistoricalPrices({ symbol: "NVDA", interval: "1d", startDate: "2026-01-01", endDate: "2026-01-02" });
    const bars = await provider.getHistoricalPrices({ symbol: "NVDA:XNGS", interval: "1d", startDate: "2026-01-02", endDate: "2026-01-03" });
    expect(bars).toHaveLength(1); expect(bars[0].close).toBe(101);
  });
  it("preserves the requested listing in provider calls and instrument identity", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ symbol: "AAPL", close: "200", currency: "USD" })));
    vi.stubGlobal("fetch", fetchMock);
    const provider = new TwelveDataProvider({ apiKey: "test" });
    expect(await provider.getInstrument("AAPL:XNAS")).toMatchObject({ symbol: "AAPL:XNAS", exchangeId: "nasdaq" });
    await provider.getQuote("AAPL:XNAS");
    const url = fetchMock.mock.calls[0][0] as URL;
    expect(url.searchParams.get("symbol")).toBe("AAPL");
    expect(url.searchParams.get("mic_code")).toBe("XNAS");
  });
  it("handles JSON quota errors and prevents repeated requests during cooldown", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: "error", code: 429, message: "Minute quota exhausted" })));
    vi.stubGlobal("fetch", fetchMock);
    const provider = new TwelveDataProvider({ apiKey: "test" });
    await expect(provider.getQuote("AAPL")).rejects.toMatchObject({ code: "rate_limited" });
    await expect(provider.getQuote("MSFT")).rejects.toMatchObject({ code: "rate_limited" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("honors Retry-After and shares health-check quote cache", async () => {
    let now = 100_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ symbol: "AAPL", close: "200", timestamp: 1757066400 })))
      .mockResolvedValueOnce(new Response("quota", { status: 429, headers: { "Retry-After": "120" } }));
    vi.stubGlobal("fetch", fetchMock);
    const provider = new TwelveDataProvider({ apiKey: "test" });
    await provider.getQuote("AAPL");
    await provider.healthCheck();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    now += 61_000;
    expect(await provider.getQuote("AAPL")).toMatchObject({ price: 200 });
    now += 62_000;
    await expect(provider.getQuote("MSFT")).rejects.toMatchObject({ code: "rate_limited" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("coalesces simultaneous requests for the same quote", async () => {
    const fetchMock = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ symbol: "AAPL", close: "200", timestamp: 1757066400 })));
    vi.stubGlobal("fetch", fetchMock);
    const provider = new TwelveDataProvider({ apiKey: "test" });
    const quotes = await Promise.all([provider.getQuote("AAPL"), provider.getQuote("aapl")]);
    expect(quotes[0]).toEqual(quotes[1]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not substitute another company when no exact ticker matches", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: [{ symbol: "OTHER", instrument_name: "Other company" }] }))));
    const provider = new TwelveDataProvider({ apiKey: "test" });
    expect(await provider.getInstrument("UNKNOWNXYZ")).toBeNull();
  });
});

describe("TwelveDataProvider cache resilience", () => {
  it("resolves catalog instruments without spending a provider search request", async () => {
    const originalFetch = globalThis.fetch;
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock;

    try {
      const provider = new TwelveDataProvider({
        apiKey: "test-api-key",
      });

      const instrument = await provider.getInstrument("NVDA");

      expect(instrument).toMatchObject({
        symbol: "NVDA",
        name: "NVIDIA Corporation",
        exchangeId: "nasdaq",
        countryCode: "US",
        currency: "USD",
        assetClass: "equity",
      });
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("serves stale cached quotes when the provider becomes rate limited", async () => {
    const originalFetch = globalThis.fetch;
    const originalDateNow = Date.now;
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: "ok",
            symbol: "NVDA",
            close: "178.32",
            change: "-2.14",
            percent_change: "-1.19",
            volume: "62450000",
            timestamp: 1757066400,
          }),
          {
            status: 200,
            headers: {
              "Content-Type": "application/json",
            },
          },
        ),
      )
      .mockResolvedValueOnce(
        new Response("Too many requests", {
          status: 429,
        }),
      );

    globalThis.fetch = fetchMock;

    try {
      const provider = new TwelveDataProvider({
        apiKey: "test-api-key",
      });

      const initialQuote = await provider.getQuote("NVDA");

      Date.now = () => originalDateNow() + 61_000;

      const staleQuote = await provider.getQuote("NVDA");

      expect(staleQuote).toEqual(initialQuote);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    } finally {
      Date.now = originalDateNow;
      globalThis.fetch = originalFetch;
    }
  });
});
