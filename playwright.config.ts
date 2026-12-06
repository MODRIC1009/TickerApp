import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: "http://127.0.0.1:3102", trace: "retain-on-failure" },
  webServer: {
    command: "npm run build && npm --workspace apps/web run start -- --port 3102",
    url: "http://127.0.0.1:3102",
    env: { PUBLIC_DEMO_MODE: "1", AI_PROVIDER: "demo-ai", GROQ_API_KEY: "" },
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
