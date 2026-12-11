import { afterEach, expect, it, vi } from "vitest";
import { guardClient, guardCapacity } from "./request-guard";

afterEach(() => vi.unstubAllEnvs());
it("one exhausted client cannot consume another client's allowance", async () => {
  for (const key of ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_URL", "KV_REST_API_TOKEN"]) vi.stubEnv(key, "");
  vi.stubEnv("REQUIRE_SHARED_STORE", "0"); vi.stubEnv("VERCEL", "1");
  const make = (ip: string) => new Request("https://example.com/api", { headers: { "x-vercel-forwarded-for": ip } });
  const first = await Promise.all(Array.from({ length: 8 }, () => guardClient(make("192.0.2.10"), "fairness-test", 4)));
  expect(first.filter(value => value === null)).toHaveLength(4);
  expect(first.filter(value => value?.status === 429)).toHaveLength(4);
  expect(await guardClient(make("192.0.2.11"), "fairness-test", 4)).toBeNull();
  expect(await guardCapacity("fairness-test", 1)).toBeNull();
  expect((await guardCapacity("fairness-test", 1))?.status).toBe(429);
});
