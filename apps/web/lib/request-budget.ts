import { sharedBudget, sharedStoreConfig } from "./shared-store";

// Local mode supports offline development. Configured shared limits fail closed.
const windows = new Map<string, { start: number; count: number }>();
export async function consumeRequestBudget(name: string, limit: number, windowMs = 60_000): Promise<boolean> {
  return await requestBudgetStatus(name, limit, windowMs) === "allowed";
}

export async function requestBudgetStatus(name: string, limit: number, windowMs = 60_000): Promise<"allowed" | "limited" | "unavailable"> {
  if (!Number.isSafeInteger(limit) || limit <= 0 || !Number.isSafeInteger(windowMs) || windowMs <= 0) return "unavailable";
  try {
    if (sharedStoreConfig()) return await sharedBudget(name, limit, windowMs) ? "allowed" : "limited";
    if (process.env.REQUIRE_SHARED_STORE === "1") return "unavailable";
  } catch { return "unavailable"; }
  const now = Date.now();
  let window = windows.get(name);
  if (!window || now - window.start >= windowMs) {
    if (windows.size >= 4096) {
      for (const [key, value] of windows) if (now - value.start >= windowMs) windows.delete(key);
      if (windows.size >= 4096 && !windows.has(name)) return "unavailable";
    }
    window = { start: now, count: 0 }; windows.set(name, window);
  }
  if (window.count >= limit) return "limited";
  window.count++; return "allowed";
}
