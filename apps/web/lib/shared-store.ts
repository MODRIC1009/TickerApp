import { createHash, randomUUID } from "node:crypto";

type Environment = Partial<NodeJS.ProcessEnv>;

/** Server-only Redis REST credentials; never expose these through NEXT_PUBLIC_. */
export function sharedStoreConfig(env: Environment = process.env) {
  const url = env.UPSTASH_REDIS_REST_URL?.trim() || env.KV_REST_API_URL?.trim();
  const token = env.UPSTASH_REDIS_REST_TOKEN?.trim() || env.KV_REST_API_TOKEN?.trim();
  if (!url && !token) return null;
  if (!url || !token) throw new Error("Shared storage configuration is incomplete.");
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || !parsed.hostname.endsWith(".upstash.io") || parsed.username || parsed.password || parsed.search || parsed.hash || (parsed.pathname !== "/" && parsed.pathname !== "") || parsed.port) {
    throw new Error("Shared storage requires an Upstash HTTPS REST endpoint.");
  }
  const namespace = env.SHARED_STORE_NAMESPACE?.trim() || `tickerapp:${env.VERCEL_ENV || env.NODE_ENV || "development"}:v1`;
  if (!/^[a-zA-Z0-9:_-]{1,100}$/.test(namespace)) throw new Error("Invalid shared storage namespace.");
  return { url: parsed.origin, token, namespace };
}

export async function redisCommand(command: (string | number)[]): Promise<unknown> {
  const config = sharedStoreConfig();
  if (!config) throw new Error("Shared storage is not configured.");
  const response = await fetch(config.url, {
    method: "POST", cache: "no-store", redirect: "error",
    headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(command), signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw new Error("Shared storage is unavailable.");
  const payload = await response.json();
  if (!payload || typeof payload !== "object" || payload.error || !("result" in payload)) throw new Error("Shared storage returned an invalid response.");
  return payload.result;
}

export function sharedKey(kind: string, identity: string): string {
  const config = sharedStoreConfig();
  if (!config) throw new Error("Shared storage is not configured.");
  return `${config.namespace}:${kind}:${createHash("sha256").update(identity).digest("hex")}`;
}

// Atomic fixed window starts at the first admitted request. Redis owns expiry.
const BUDGET_SCRIPT = `
local count = tonumber(redis.call('GET', KEYS[1]) or '0')
if count >= tonumber(ARGV[1]) then return 0 end
count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[2]) end
return 1`;

export async function sharedBudget(name: string, limit: number, windowMs: number): Promise<boolean> {
  const result = await redisCommand(["EVAL", BUDGET_SCRIPT, 1, sharedKey("budget", name), limit, windowMs]);
  if (result !== 0 && result !== 1) throw new Error("Invalid shared budget response.");
  return result === 1;
}

type MarketEntry = { value: unknown; expiresAt: number };
export function sharedMarketStorage(account: string) {
  return {
    async get(key: string): Promise<MarketEntry | undefined> {
      const value = await redisCommand(["GET", sharedKey("market", `${account}:${key}`)]);
      if (value === null) return undefined;
      if (typeof value !== "string") throw new Error("Invalid shared cache entry.");
      const entry = JSON.parse(value) as MarketEntry;
      if (!entry || !Number.isFinite(entry.expiresAt) || Date.now() - entry.expiresAt > 86_400_000) return undefined;
      return entry;
    },
    async set(key: string, entry: MarketEntry) {
      const ttl = Math.min(172_800_000, Math.max(1, entry.expiresAt + 86_400_000 - Date.now()));
      await redisCommand(["SET", sharedKey("market", `${account}:${key}`), JSON.stringify(entry), "PX", Math.ceil(ttl)]);
    },
  };
}

// One reservation covers the account's rolling minute AND UTC day across replicas.
// Redis time prevents server clock skew from changing the daily reset.
const MARKET_BUDGET_SCRIPT = `
local time = redis.call('TIME')
local now = tonumber(time[1]) * 1000 + math.floor(tonumber(time[2]) / 1000)
local day = math.floor(tonumber(time[1]) / 86400)
local dailyKey = KEYS[2] .. ':' .. day
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now - 60000)
if redis.call('ZCARD', KEYS[1]) >= 8 or tonumber(redis.call('GET', dailyKey) or '0') >= 800 then return 0 end
redis.call('ZADD', KEYS[1], now, ARGV[1])
redis.call('PEXPIRE', KEYS[1], 60000)
redis.call('INCR', dailyKey)
redis.call('EXPIRE', dailyKey, 86400)
return 1`;

export async function reserveSharedMarketRequest(account: string): Promise<boolean> {
  // Deliberately independent of deployment namespace: previews sharing a provider
  // key must share its quota. Other apps using another Redis remain unaccounted.
  const id = createHash("sha256").update(account).digest("hex");
  const result = await redisCommand(["EVAL", MARKET_BUDGET_SCRIPT, 2, `tickerapp:provider:${id}:minute`, `tickerapp:provider:${id}:day`, randomUUID()]);
  if (result !== 0 && result !== 1) throw new Error("Invalid provider budget response.");
  return result === 1;
}
