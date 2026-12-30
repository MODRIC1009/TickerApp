
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
vi.mock("@/lib/request-guard", () => ({ guardClient: vi.fn(() => null), guardCapacity: vi.fn(() => null) }));

function createRequest(body: unknown): Request {
  return new Request(
    "http://localhost/api/ai/research",
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    },
  );
}

const instrument = {
  symbol: "AAPL",
  name: "Apple Inc.",
  exchangeId: "NASDAQ",
  countryCode: "US",
  currency: "USD",
  assetClass: "equity" as const,
};

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("AI_PROVIDER", "demo-ai");
  vi.stubEnv("AI_API_KEY", "");
  vi.stubEnv("AI_BASE_URL", "");
  vi.stubEnv("AI_MODEL", "");

  const globalForAI = globalThis as typeof globalThis & {
    tickerAIContainer?: unknown;
  };

  delete globalForAI.tickerAIContainer;
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
  vi.unstubAllEnvs();

  const globalForAI = globalThis as typeof globalThis & {
    tickerAIContainer?: unknown;
  };

  delete globalForAI.tickerAIContainer;
});

describe("POST /api/ai/research", () => {
  it("verifies a directory-only equity before hosted research without sample enrichment", async () => {
    vi.stubEnv("PUBLIC_DEMO_MODE", "1");
    vi.stubEnv("SECURITY_DIRECTORY_PROVIDER", "twelve-data");
    vi.stubEnv("SEC_RESEARCH_ENABLED", "0");
    vi.stubEnv("AI_PROVIDER", "groq");
    vi.stubEnv("GROQ_API_KEY", "test-key");
    const directory = await import("@/lib/security-directory");
    const alcoa = { ...instrument, symbol: "AA:XNYS", name: "Alcoa Corporation", exchangeId: "nyse" };
    vi.spyOn(directory, "getSecurityDirectory").mockResolvedValue({
      instruments: [alcoa], source: "fixture", updatedAt: new Date().toISOString()
    });
    const send = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("", { status: 429 }));
    const { POST } = await import("./route");
    const request = (symbol: string) => createRequest({
      instrument: { ...alcoa, name: "Forged name", symbol }, question: "Explain asset turnover"
    }) as never;
    expect((await POST(request("AA:XLON"))).status).toBe(404);
    expect(send).not.toHaveBeenCalled();
    expect((await POST(request("AA:XNYS"))).status).toBe(429);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][1]?.body).toContain("Alcoa Corporation");
    expect(send.mock.calls[0][1]?.body).not.toContain("Forged name");
  });
  it("never sends sample prices or risk measurements to hosted AI", async () => {
    vi.stubEnv("PUBLIC_DEMO_MODE", "1");
    vi.stubEnv("AI_PROVIDER", "groq");
    vi.stubEnv("GROQ_API_KEY", "test-key");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("", { status: 429 }));
    const { POST } = await import("./route");
    const response = await POST(createRequest({ instrument, question: "Explain volatility", quote: { price: 987654, change: 2, changePercent: 1, volume: 1000, marketCap: 1000000, timestamp: "2026-09-06T10:00:00.000Z" } }) as never);
    expect(response.status).toBe(429);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("https://api.groq.com/openai/v1/chat/completions");
    const request = JSON.parse(fetchMock.mock.calls[0][1]?.body as string);
    expect(request.response_format).toMatchObject({ type: "json_schema", json_schema: { strict: true } });
    expect(request.max_completion_tokens).toBe(3072);
    expect(request.include_reasoning).toBe(false);
    const prompt = request.messages[0].content;
    expect(prompt).toContain("No quote was supplied.");
    expect(prompt).toContain("Calculated risk is unavailable");
    expect(prompt).toContain("Sample-data mode");
    expect(prompt).not.toContain("987654");
  });
  it("returns structured research in explicitly configured demo mode", async () => {
    const { POST } = await import("./route");
    const response = await POST(
      createRequest({
        instrument,
        question: "What should I research about this company?",
      }) as never,
    );

    expect(response.status).toBe(200);

    const body = await response.json();

    expect(body.data.instrument.symbol).toBe("AAPL");
    expect(body.data.providerId).toBe("demo-ai");
    expect(body.data.thesis).toBeTruthy();
  });

  it("accepts quote data", async () => {
    const { POST } = await import("./route");
    const response = await POST(
      createRequest({
        instrument,
        quote: {
          price: 200,
          change: 2,
          changePercent: 1,
          volume: 1000000,
          marketCap: 3000000000000,
          timestamp: "2026-09-06T10:00:00.000Z",
        },
      }) as never,
    );

    expect(response.status).toBe(200);

    const body = await response.json();

    expect(
      body.data.sections.find(
        (section: { title: string }) =>
          section.title === "Market Context",
      )?.summary,
    ).toContain("200");
  });

  it("returns 400 when the instrument is missing", async () => {
    const { guardCapacity } = await import("@/lib/request-guard");
    vi.mocked(guardCapacity).mockClear();
    const { POST } = await import("./route");
    const response = await POST(
      createRequest({
        question: "Research this company.",
      }) as never,
    );

    expect(response.status).toBe(400);
    expect(guardCapacity).not.toHaveBeenCalled();

    await expect(response.json()).resolves.toEqual({
      error: "Research instrument is required.",
      code: "invalid_request",
      providerId: null,
    });
  });

  it("returns 400 for an empty research question", async () => {
    const { POST } = await import("./route");
    const response = await POST(
      createRequest({
        instrument,
        question: "   ",
      }) as never,
    );

    expect(response.status).toBe(400);

    await expect(response.json()).resolves.toEqual({
      error: "Research question cannot be empty when provided.",
      code: "invalid_request",
      providerId: null,
    });
  });
});
