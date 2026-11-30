import { createHash } from "node:crypto";
import type { ResearchInput, ResearchResult } from "@tickerapp/ai";

const cache = new Map<string, { expiresAt: number; result: Promise<ResearchResult> }>();

/** Private process cache: full question and evidence identity, never a public HTTP cache. */
export function cachedResearch(provider: string, input: ResearchInput, generate: () => Promise<ResearchResult>): Promise<ResearchResult> {
  const evidence = { ...input, fundamentals: input.fundamentals ? { ...input.fundamentals, retrievedAt: undefined } : undefined };
  const key = createHash("sha256").update(JSON.stringify([provider, evidence])).digest("hex");
  const entry = cache.get(key);
  if (entry && entry.expiresAt > Date.now()) return entry.result;
  if (cache.size >= 64) cache.delete(cache.keys().next().value!);
  const result = Promise.resolve().then(generate).catch(error => {
    if (cache.get(key)?.result === result) cache.delete(key);
    throw error;
  });
  cache.set(key, { expiresAt: Date.now() + 300_000, result });
  return result;
}
