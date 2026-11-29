import os from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

// Simulated user tests (spec 4.15, D-42). `npm run test:sim` deletes data/db.json, then Playwright builds the app
// with NEXT_PUBLIC_SIM_SPEECH=1, starts it on port 3100 and runs sim/sim.spec.ts in headless Chromium,
// one test per persona, 120 seconds each.
export default defineConfig({
  testDir: "sim",
  testMatch: "sim.spec.ts",
  timeout: 120_000,
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: "list",
  outputDir: path.join(os.tmpdir(), "abhyaas-sim-results"),
  use: {
    baseURL: "http://localhost:3100",
    headless: true,
    permissions: ["microphone"],
    viewport: { width: 375, height: 800 },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 375, height: 800 } } }],
  webServer: {
    command: "npm run build && npm run start -- -p 3100",
    url: "http://localhost:3100/api/health",
    // PM-44: always demo mode with file storage, whatever a local .env holds.
    env: { NEXT_PUBLIC_SIM_SPEECH: "1", STT_PROVIDER: "browser", TTS_PROVIDER: "browser", LLM_PROVIDER: "none", STORAGE: "file" },
    reuseExistingServer: false,
    timeout: 300_000,
  },
});
