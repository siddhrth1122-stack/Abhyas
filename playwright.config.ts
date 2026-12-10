import os from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

// Simulated user tests (spec 4.15, D-42, AC-61). `npm run test:sim` (sim/run.mjs) provides DATABASE_URL (its own PGlite
// socket server unless DATABASE_URL is set), then Playwright builds the app with NEXT_PUBLIC_SIM_SPEECH=1, starts it
// on port 3100 and runs sim/sim.spec.ts and sim/types.spec.ts in headless Chromium, 120 seconds per test.
export default defineConfig({
  testDir: "sim",
  testMatch: ["sim.spec.ts", "types.spec.ts"],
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
    // PM-44: always demo mode (browser voice, no LLM, OTP_MODE=demo), whatever a local .env holds. DATABASE_URL comes from sim/run.mjs.
    env: { NEXT_PUBLIC_SIM_SPEECH: "1", STT_PROVIDER: "browser", TTS_PROVIDER: "browser", LLM_PROVIDER: "none", OTP_MODE: "demo" },
    reuseExistingServer: false,
    timeout: 300_000,
  },
});
