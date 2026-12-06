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
