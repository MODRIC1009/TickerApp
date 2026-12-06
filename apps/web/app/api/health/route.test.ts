import { afterEach, expect, it, vi } from "vitest";
import { GET } from "./route";
afterEach(() => vi.unstubAllEnvs());
it("reports sample data accurately without exposing configured credentials", async () => {
  vi.stubEnv("PUBLIC_DEMO_MODE", "1"); vi.stubEnv("AI_PROVIDER", "groq"); vi.stubEnv("GROQ_API_KEY", "secret-test-value");
  const response = GET(); const body = await response.text();
  expect(response.status).toBe(200); expect(body).toContain('"marketData":"sample"'); expect(body).not.toContain("secret-test-value");
});
it("returns 503 when hosted AI credentials are missing", () => {
  vi.stubEnv("PUBLIC_DEMO_MODE", "1"); vi.stubEnv("AI_PROVIDER", "groq"); vi.stubEnv("GROQ_API_KEY", "");
  expect(GET().status).toBe(503);
});
it("does not claim readiness when required shared storage is absent", () => {
  vi.stubEnv("PUBLIC_DEMO_MODE", "1"); vi.stubEnv("AI_PROVIDER", "demo-ai");
  vi.stubEnv("REQUIRE_SHARED_STORE", "1");
  vi.stubEnv("UPSTASH_REDIS_REST_URL", ""); vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  vi.stubEnv("KV_REST_API_URL", ""); vi.stubEnv("KV_REST_API_TOKEN", "");
  expect(GET().status).toBe(503);
});
it("reports shared configuration without leaking credentials or probing providers", async () => {
  vi.stubEnv("PUBLIC_DEMO_MODE", "1"); vi.stubEnv("AI_PROVIDER", "demo-ai");
  vi.stubEnv("REQUIRE_SHARED_STORE", "1");
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://private-test.upstash.io"); vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "private-token");
  const response = GET(), body = await response.text();
  expect(response.status).toBe(200); expect(body).toContain('"mode":"shared"');
  expect(body).not.toContain("private-test"); expect(body).not.toContain("private-token");
});
