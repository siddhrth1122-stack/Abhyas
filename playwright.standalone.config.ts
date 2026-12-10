import os from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

// Standalone runtime check (QA B-1, M-1). `npm run test:standalone` runs sim/run.mjs with this config: the same
// PGlite database setup as `npm run test:sim`, but the app runs as the Dockerfile runs it (sim/standalone.mjs:
// `node .next/standalone/server.js` with HOSTNAME=0.0.0.0), and the browser uses http://localhost:3101.
export default defineConfig({
  testDir: "sim",
  testMatch: ["standalone.spec.ts"],
  timeout: 120_000,
  workers: 1,
  retries: 0,
  reporter: "list",
  outputDir: path.join(os.tmpdir(), "abhyaas-standalone-results"),
  use: { baseURL: "http://localhost:3101", headless: true },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run build && node sim/standalone.mjs",
    url: "http://localhost:3101/api/health",
    // Demo mode as in playwright.config.ts (OTP_MODE=demo gives the on-screen code). DATABASE_URL comes from sim/run.mjs.
    env: { PORT: "3101", HOSTNAME: "0.0.0.0", STT_PROVIDER: "browser", TTS_PROVIDER: "browser", LLM_PROVIDER: "none", OTP_MODE: "demo" },
    reuseExistingServer: false,
    timeout: 300_000,
  },
});
