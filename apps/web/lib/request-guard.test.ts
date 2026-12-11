import { afterEach, expect, it, vi } from "vitest";
import { clientBudgetIdentity, guardClient, guardCapacity } from "./request-guard";
import { requestBudgetStatus } from "./request-budget";
vi.mock("./request-budget", () => ({ requestBudgetStatus: vi.fn(async () => "allowed") }));
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); vi.mocked(requestBudgetStatus).mockResolvedValue("allowed"); });
const request = (headers: Record<string, string> = {}) => new Request("https://tickerapp.example/api", { headers });

it("trusts only Vercel's valid platform address, not user forwarding headers", () => {
  vi.stubEnv("VERCEL", "1");
  expect(clientBudgetIdentity(request({ "x-vercel-forwarded-for": "192.0.2.1", "x-forwarded-for": "1.1.1.1" }))).toBe(clientBudgetIdentity(request({ "x-vercel-forwarded-for": "192.0.2.1", "x-forwarded-for": "8.8.8.8" })));
  expect(clientBudgetIdentity(request({ "x-vercel-forwarded-for": "192.0.2.2" }))).not.toBe(clientBudgetIdentity(request({ "x-vercel-forwarded-for": "192.0.2.1" })));
  expect(clientBudgetIdentity(request({ "x-vercel-forwarded-for": "192.0.2.1, 1.1.1.1" }))).toBe(clientBudgetIdentity(request()));
  vi.stubEnv("VERCEL", "0");
  expect(clientBudgetIdentity(request({ "x-vercel-forwarded-for": "192.0.2.2" }))).toBe(clientBudgetIdentity(request()));
});
it("rejects cross-site requests without reserving work", async () => {
  expect((await guardClient(request({ origin: "https://evil.example" }), "ai", 4))?.status).toBe(403);
  expect((await guardClient(request({ "sec-fetch-site": "cross-site" }), "ai", 4))?.status).toBe(403);
  expect(requestBudgetStatus).not.toHaveBeenCalled();
});
it("separates client allowances from global capacity and distinguishes outages", async () => {
  vi.stubEnv("VERCEL", "1");
  await guardClient(request({ "x-vercel-forwarded-for": "192.0.2.1" }), "ai", 4);
  expect(requestBudgetStatus).toHaveBeenCalledWith(expect.stringMatching(/^client:ai:[a-f0-9]{64}$/), 4);
  vi.mocked(requestBudgetStatus).mockResolvedValue("limited");
  expect((await guardClient(request(), "ai", 4))?.status).toBe(429);
  vi.mocked(requestBudgetStatus).mockResolvedValue("unavailable");
  const failure = await guardCapacity("ai", 10);
  expect(failure?.status).toBe(503);
  expect(await failure?.json()).toMatchObject({ code: "service_unavailable" });
});
