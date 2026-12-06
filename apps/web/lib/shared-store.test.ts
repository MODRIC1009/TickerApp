import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { redisCommand, reserveSharedMarketRequest, sharedBudget, sharedMarketStorage, sharedStoreConfig } from "./shared-store";

beforeEach(() => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://test.upstash.io");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "private-test-token");
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it("rejects incomplete credentials and endpoints that could disclose the token", () => {
  expect(sharedStoreConfig({})).toBeNull();
  expect(() => sharedStoreConfig({ UPSTASH_REDIS_REST_URL: "https://test.upstash.io" })).toThrow("incomplete");
  for (const url of ["http://test.upstash.io", "https://upstash.io.attacker.com", "https://user:password@test.upstash.io", "https://test.upstash.io?token=x"]) {
    expect(() => sharedStoreConfig({ UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: "secret" })).toThrow();
  }
  expect(sharedStoreConfig({ KV_REST_API_URL: "https://test.upstash.io", KV_REST_API_TOKEN: "secret" })?.url).toBe("https://test.upstash.io");
});

it("uses authenticated POST, refuses redirects and never places a token in the URL", async () => {
  const fetcher = vi.fn().mockResolvedValue(Response.json({ result: 1 })); vi.stubGlobal("fetch", fetcher);
  await expect(sharedBudget("research", 10, 60_000)).resolves.toBe(true);
  const [url, init] = fetcher.mock.calls[0];
  expect(url).toBe("https://test.upstash.io");
  expect(init).toMatchObject({ method: "POST", redirect: "error", cache: "no-store" });
  const command = JSON.parse(init.body);
  expect(command[0]).toBe("EVAL"); expect(command.slice(-2)).toEqual([10, 60_000]);
  expect(command.join(" ")).not.toContain("private-test-token");
});

it("rejects provider errors and malformed budget responses", async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ error: "secret upstream detail" }))
    .mockResolvedValueOnce(Response.json({ result: "yes" }))
    .mockResolvedValueOnce(new Response("unavailable", { status: 503 }));
  vi.stubGlobal("fetch", fetcher);
  await expect(redisCommand(["GET", "key"])).rejects.toThrow("invalid response");
  await expect(sharedBudget("test", 1, 1000)).rejects.toThrow("Invalid shared budget");
  await expect(redisCommand(["GET", "key"])).rejects.toThrow("unavailable");
});

it("expires shared observations and hashes provider identity in cache keys", async () => {
  const entry = { value: { close: 12 }, expiresAt: Date.now() + 1000 };
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ result: JSON.stringify(entry) }))
    .mockResolvedValueOnce(Response.json({ result: "OK" }))
    .mockResolvedValueOnce(Response.json({ result: JSON.stringify({ ...entry, expiresAt: Date.now() - 90_000_000 }) }));
  vi.stubGlobal("fetch", fetcher);
  const storage = sharedMarketStorage("provider-secret");
  await expect(storage.get("quote:AAPL")).resolves.toEqual(entry);
  await storage.set("quote:AAPL", entry);
  const command = JSON.parse(fetcher.mock.calls[1][1].body);
  expect(command[1]).not.toContain("provider-secret");
  expect(command[3]).toBe("PX"); expect(command[4]).toBeGreaterThan(86_000_000);
  await expect(storage.get("quote:AAPL")).resolves.toBeUndefined();
});

it("shares provider quota across deployment namespaces and uses unique reservations", async () => {
  const fetcher = vi.fn().mockImplementation(() => Promise.resolve(Response.json({ result: 1 })));
  vi.stubGlobal("fetch", fetcher);
  vi.stubEnv("SHARED_STORE_NAMESPACE", "preview"); await reserveSharedMarketRequest("same-account");
  vi.stubEnv("SHARED_STORE_NAMESPACE", "production"); await reserveSharedMarketRequest("same-account");
  const a = JSON.parse(fetcher.mock.calls[0][1].body), b = JSON.parse(fetcher.mock.calls[1][1].body);
  expect(a.slice(3, 5)).toEqual(b.slice(3, 5)); expect(a[5]).not.toBe(b[5]);
});
