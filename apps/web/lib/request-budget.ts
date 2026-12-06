import { sharedBudget, sharedStoreConfig } from "./shared-store";

// Local mode supports offline development. Configured shared limits fail closed.
const windows = new Map<string, { start: number; count: number }>();
export async function consumeRequestBudget(name: string, limit: number, windowMs = 60_000): Promise<boolean> {
  if (!Number.isSafeInteger(limit) || limit <= 0 || !Number.isSafeInteger(windowMs) || windowMs <= 0) return false;
  try {
    if (sharedStoreConfig()) return await sharedBudget(name, limit, windowMs);
    if (process.env.REQUIRE_SHARED_STORE === "1") return false;
  } catch { return false; }
  const now = Date.now();
  let window = windows.get(name);
  if (!window || now - window.start >= windowMs) {
    window = { start: now, count: 0 }; windows.set(name, window);
  }
  if (window.count >= limit) return false;
  window.count++; return true;
}
