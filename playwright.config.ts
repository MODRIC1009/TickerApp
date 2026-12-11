import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: "http://127.0.0.1:3102", trace: "retain-on-failure" },
  webServer: process.env.TICKER_E2E_EXTERNAL_SERVER === "1" ? undefined : {
    command: "node node_modules/next/dist/bin/next start apps/web --hostname 127.0.0.1 --port 3102",
    url: "http://127.0.0.1:3102",
    env: { PUBLIC_DEMO_MODE: "1", AI_PROVIDER: "demo-ai", GROQ_API_KEY: "", UPSTASH_REDIS_REST_URL: "", UPSTASH_REDIS_REST_TOKEN: "", KV_REST_API_URL: "", KV_REST_API_TOKEN: "", REQUIRE_SHARED_STORE: "0" },
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
