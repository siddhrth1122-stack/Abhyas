import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as configRoute } from "../src/app/api/config/route";

// AC-20 (spec S-8): R1 AC-4 with every Round 2 secret variable also set to `test-secret-123`. This test covers the
// /api/config part; the `.next/static` part needs a build and is checked on the built output (as R1 AC-4 was).

const SECRET = "test-secret-123";
const SECRET_VARS = [
  // Round 1 (R1 AC-4)
  "WISPR_API_KEY",
  "OPENAI_API_KEY",
  "ANTHROPIC_API_KEY",
  "SARVAM_API_KEY",
  "ELEVENLABS_API_KEY",
  "BLOB_READ_WRITE_TOKEN",
  // Round 2 (spec section 7)
  "DATABASE_URL",
  "BREVO_API_KEY",
  "VAPID_PRIVATE_KEY",
  "CRON_SECRET",
  "BACKUP_ENCRYPTION_KEY",
  "SENTRY_DSN",
];

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("AC-20 no secret in /api/config", () => {
  it("does not contain test-secret-123 with every secret set and the keyed providers and email OTP on", async () => {
    for (const k of SECRET_VARS) vi.stubEnv(k, SECRET);
    vi.stubEnv("STT_PROVIDER", "sarvam");
    vi.stubEnv("TTS_PROVIDER", "sarvam");
    vi.stubEnv("LLM_PROVIDER", "anthropic");
    vi.stubEnv("OTP_MODE", "email");
    vi.stubEnv("OTP_EMAIL_FROM", "sender@example.com");
    vi.stubEnv("VERCEL", "");
    const res = configRoute();
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).not.toContain(SECRET);
    expect(JSON.parse(text).auth).toEqual({ otpMode: "email", signIn: true, trial: false });
  });
});
