import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, rename, stat, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { MarketDataError } from "@tickerapp/market-data";

type Entry = { value: unknown; expiresAt: number };
type Usage = { day: string; count: number; requests: number[] };

/** Single-server free-plan storage. No API key or portfolio information is saved. */
export function createLocalMarketCache(root: string, account: string) {
  const directory = join(root, createHash("sha256").update(account).digest("hex").slice(0, 24));
  let usage: Usage | undefined;
  let queue: Promise<void> = Promise.resolve();
  let writes = 0;
  const filename = (key: string) => join(directory, `${createHash("sha256").update(key).digest("hex")}.json`);
  async function save(path: string, value: unknown) {
    await mkdir(directory, { recursive: true });
    const temporary = `${path}.${randomUUID()}.tmp`;
    await writeFile(temporary, JSON.stringify(value), "utf8");
    await rename(temporary, path);
    // Bound local disk use, including old date-window files and abandoned writes.
    if (writes++ % 100 === 0) {
      await (async () => {
        const files = await readdir(directory);
        const records = await Promise.all(files.filter(name => join(directory, name) !== filename("usage")).map(async name => ({ path: join(directory, name), modified: (await stat(join(directory, name))).mtimeMs })));
        records.sort((a, b) => b.modified - a.modified);
        await Promise.all(records.filter((record, index) => index >= 2000 || Date.now() - record.modified > 48 * 3_600_000).map(record => unlink(record.path).catch(() => undefined)));
      })().catch(() => undefined);
    }
  }
  return {
    storage: {
      async get(key: string): Promise<Entry | undefined> {
        try {
          const entry = JSON.parse(await readFile(filename(key), "utf8")) as Entry;
          if (!Number.isFinite(entry.expiresAt) || Date.now() - entry.expiresAt > 86_400_000) return undefined;
          return entry;
        } catch { return undefined; }
      },
      async set(key: string, entry: Entry) { await save(filename(key), entry); },
    },
    async beforeRequest(endpoint: string) {
      const next = queue.then(async () => {
        const now = Date.now();
        const day = new Date(now).toISOString().slice(0, 10);
        if (!usage) {
          try { usage = JSON.parse(await readFile(filename("usage"), "utf8")) as Usage; } catch { /* first run */ }
        }
        if (!usage || usage.day !== day || !Number.isFinite(usage.count) || !Array.isArray(usage.requests)) usage = { day, count: 0, requests: [] };
        usage.requests = usage.requests.filter(time => Number.isFinite(time) && now - time < 60_000);
        if (endpoint === "/profile") throw new MarketDataError("provider_unavailable", "Company profiles require a provider entitlement beyond the free plan. No credits were spent.");
        if (usage.count >= 800 || usage.requests.length >= 8) {
          throw new MarketDataError("rate_limited", usage.count >= 800
            ? "Free daily data budget reached. Saved data is used where available; fresh requests resume after 05:30 IST (00:00 UTC)."
            : "Free minute data budget reached. Saved data is used where available; retry in about one minute.");
        }
        usage.count += 1;
        usage.requests.push(now);
        // Reserve before sending. A read-only filesystem degrades to memory;
        // persistence failure must never crash a stock page.
        await save(filename("usage"), usage).catch(() => undefined);
      });
      queue = next.catch(() => undefined);
      return next;
    },
  };
}
