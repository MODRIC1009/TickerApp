import { afterEach, expect, it, vi } from "vitest";
import { consumeRequestBudget } from "./request-budget";
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers(); });

it("bounds simultaneous local requests and recovers after expiry", async () => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", ""); vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  vi.stubEnv("KV_REST_API_URL", ""); vi.stubEnv("KV_REST_API_TOKEN", "");
  vi.stubEnv("REQUIRE_SHARED_STORE", "0");
  vi.useFakeTimers();
  expect((await Promise.all(Array.from({ length: 50 }, () => consumeRequestBudget("concurrency", 10)))).filter(Boolean)).toHaveLength(10);
  vi.advanceTimersByTime(60_000);
  expect(await consumeRequestBudget("concurrency", 10)).toBe(true);
});

it("fails closed when required storage is missing or configured storage is offline", async () => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", ""); vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  vi.stubEnv("KV_REST_API_URL", ""); vi.stubEnv("KV_REST_API_TOKEN", "");
  vi.stubEnv("REQUIRE_SHARED_STORE", "1");
  expect(await consumeRequestBudget("missing", 10)).toBe(false);
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://test.upstash.io"); vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "secret");
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
  expect(await consumeRequestBudget("offline", 10)).toBe(false);
});
