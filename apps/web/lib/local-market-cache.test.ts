import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { createLocalMarketCache } from "./local-market-cache";

const roots: string[] = [];
async function root() { const path = await mkdtemp(join(tmpdir(), "ticker-cache-test-")); roots.push(path); return path; }
afterEach(async () => { vi.restoreAllMocks(); await Promise.all(roots.splice(0).map(path => rm(path, { recursive: true, force: true }))); });
it("restores data after recreation and isolates accounts", async () => {
  const path = await root();
  const entry = { value: { price: 123 }, expiresAt: Date.now() + 60_000 };
  await createLocalMarketCache(path, "account-a").storage.set("quote:AAPL", entry);
  expect(await createLocalMarketCache(path, "account-a").storage.get("quote:AAPL")).toEqual(entry);
  expect(await createLocalMarketCache(path, "account-b").storage.get("quote:AAPL")).toBeUndefined();
});
it("reserves credits across concurrent callers and restarts", async () => {
  const path = await root();
  let now = Date.now(); vi.spyOn(Date, "now").mockImplementation(() => now);
  const cache = createLocalMarketCache(path, "quota");
  const attempts = await Promise.allSettled(Array.from({ length: 9 }, () => cache.beforeRequest("/quote")));
  expect(attempts.filter(item => item.status === "fulfilled")).toHaveLength(8);
  await expect(createLocalMarketCache(path, "quota").beforeRequest("/quote")).rejects.toMatchObject({ code: "rate_limited" });
  now += 60_001;
  await expect(cache.beforeRequest("/time_series")).resolves.toBeUndefined();
});
it("expires old entries and rejects paid-only profiles without spending quote credits", async () => {
  const cache = createLocalMarketCache(await root(), "expiry");
  await cache.storage.set("old", { value: {}, expiresAt: Date.now() - 86_400_001 });
  expect(await cache.storage.get("old")).toBeUndefined();
  await expect(cache.beforeRequest("/profile")).rejects.toMatchObject({ code: "provider_unavailable" });
  await expect(Promise.all(Array.from({ length: 8 }, () => cache.beforeRequest("/quote")))).resolves.toHaveLength(8);
});
