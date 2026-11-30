// Process-local backstop. Public replicas also need a shared ingress limiter.
const windows = new Map<string, { start: number; count: number }>();
export function consumeRequestBudget(name: string, limit: number, windowMs = 60_000): boolean {
  const now = Date.now();
  let window = windows.get(name);
  if (!window || now - window.start >= windowMs) {
    window = { start: now, count: 0 }; windows.set(name, window);
  }
  if (window.count >= limit) return false;
  window.count++; return true;
}
