import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { route } from "../src/lib/server/http";
import { checkOtpIp, checkPaid, recordOtpIp, tryConsumeAiForScoring } from "../src/lib/server/rateLimit";
import { createTestDb, setClockForTests, type TestDb } from "./helpers/testDb";

// AC-19 limiter part (spec S-5) and the per-IP OTP limit of AC-6 (spec OQ-25, AD-R2-24), with a fake clock.
// The POST /api/attempts part of AC-19 is added after WP-B merges.

const T0 = new Date("2026-12-10T06:30:00Z");
const at = (sec: number) => new Date(T0.getTime() + sec * 1000);

let db: TestDb;
beforeAll(async () => {
  db = await createTestDb({ now: T0 });
});
afterAll(async () => {
  await db.close();
});
beforeEach(async () => {
  await db.sql.query("delete from rate_limit_hits");
});

async function hits(bucket: string): Promise<number> {
  const rows = await db.sql.query<{ n: number }>("select count(*)::int as n from rate_limit_hits where bucket = $1", [bucket]);
  return rows[0].n;
}

describe("AC-19 paid limits", () => {
  it("refuses the 31st speech request from one IP within 60 seconds, and records no hit for it", async () => {
    for (let i = 0; i < 30; i++) expect(await checkPaid("speech", "1.1.1.1", "hotel-kesar", at(i))).toEqual({ ok: true });
    expect(await checkPaid("speech", "1.1.1.1", "hotel-kesar", at(59))).toEqual({ ok: false, kind: "speech" });
    expect(await hits("ip:1.1.1.1:speech")).toBe(30);
    expect(await hits("biz:hotel-kesar:paid")).toBe(30);
    // Another IP is not affected; the window slides (hit at 0 s leaves at 60 s).
    expect(await checkPaid("speech", "2.2.2.2", "hotel-kesar", at(59))).toEqual({ ok: true });
    expect(await checkPaid("speech", "1.1.1.1", "hotel-kesar", at(60))).toEqual({ ok: true });
  });

  it("refuses the 21st AI request from one IP within 60 seconds", async () => {
    for (let i = 0; i < 20; i++) expect(await checkPaid("ai", "1.1.1.1", "hotel-kesar", at(i))).toEqual({ ok: true });
    expect(await checkPaid("ai", "1.1.1.1", "hotel-kesar", at(30))).toEqual({ ok: false, kind: "ai" });
    // Speech has its own IP bucket.
    expect(await checkPaid("speech", "1.1.1.1", "hotel-kesar", at(30))).toEqual({ ok: true });
  });

  it("refuses the 121st paid request for one business within 60 seconds, from any IP", async () => {
    for (let i = 0; i < 120; i++) {
      const kind = i % 2 === 0 ? "speech" : "ai";
      expect(await checkPaid(kind, `10.0.0.${i}`, "hotel-kesar", at(i % 60))).toEqual({ ok: true });
    }
    expect(await checkPaid("speech", "10.0.1.1", "hotel-kesar", at(59))).toEqual({ ok: false, kind: "paid" });
    expect(await hits("ip:10.0.1.1:speech")).toBe(0);
    // Another business is not affected.
    expect(await checkPaid("speech", "10.0.1.1", "swad-restaurant", at(59))).toEqual({ ok: true });
  });

  it("LLM scoring takes an AI hit and reports false when the AI limit is full (OQ-34)", async () => {
    for (let i = 0; i < 19; i++) await checkPaid("ai", "1.1.1.1", "hotel-kesar", at(i));
    expect(await tryConsumeAiForScoring("1.1.1.1", "hotel-kesar", at(20))).toBe(true);
    expect(await tryConsumeAiForScoring("1.1.1.1", "hotel-kesar", at(21))).toBe(false);
    expect(await hits("ip:1.1.1.1:ai")).toBe(20);
  });

  it("a paid route gets 429 rate_limited from the route wrapper on the 31st speech request", async () => {
    const stdout = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    try {
      setClockForTests(T0);
      const handler = route(() => Response.json({ ok: true }), {
        context: { demo: "yes", owner: "yes", staffMode: "yes", staff: "yes" },
        paid: "speech",
      });
      const call = () =>
        handler(new Request("http://localhost/api/tts?biz=hotel-kesar", { headers: { "x-forwarded-for": "3.3.3.3, 10.0.0.1" } }));
      for (let i = 0; i < 30; i++) expect((await call()).status).toBe(200);
      const res = await call();
      expect(res.status).toBe(429);
      expect((await res.json()).error.code).toBe("rate_limited");
      const logged = stdout.mock.calls.map((c) => String(c[0])).join("");
      expect(logged).toContain("rate_limited");
    } finally {
      setClockForTests(null);
      stdout.mockRestore();
    }
  });
});

describe("AC-19 POST /api/attempts over the AI limit (spec OQ-34)", () => {
  it("returns 200, saves and meters the attempt with keyword scoring, logs rate_limited and does not call the LLM", async () => {
    const { POST } = await import("../src/app/api/attempts/route");
    const stdout = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    vi.stubEnv("LLM_PROVIDER", "openai");
    vi.stubEnv("LLM_MODEL", "test-model");
    vi.stubEnv("OPENAI_API_KEY", "sk-test-invalid");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    try {
      for (let i = 0; i < 20; i++) expect(await checkPaid("ai", "7.7.7.7", "hotel-kesar", at(i))).toEqual({ ok: true });
      setClockForTests(at(30));
      const turn = {
        id: "t1",
        speaker: "staff",
        text: "sorry sir",
        textDeva: null,
        status: "ok",
        kind: "staff",
        atMs: 0,
        durationMs: 1000,
        confidence: null,
        sttSource: "browser",
        replySource: "llm",
        ttsSource: "browser",
      };
      const body = {
        staffId: "staff-ravi",
        situationId: "sit-early-checkin",
        personaId: "p-emma",
        lang: "hinglish",
        mode: "keyed",
        startedAt: "2026-12-10T06:28:00.000Z",
        endedAt: "2026-12-10T06:29:30.000Z",
        durationSec: 90,
        endReason: "end_button",
        pushToTalkUsed: false,
        turns: [turn],
      };
      const res = await POST(
        new Request("http://localhost/api/attempts?biz=hotel-kesar", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-forwarded-for": "7.7.7.7" },
          body: JSON.stringify(body),
        }),
      );
      expect(res.status).toBe(200);
      const { attempt } = await res.json();
      expect(attempt.scoringSource).toBe("keyword");
      expect(fetchSpy).not.toHaveBeenCalled();
      const events = stdout.mock.calls.map((c) => String(c[0])).filter((l) => l.includes('"event":"rate_limited"'));
      expect(events.map((l) => JSON.parse(l))).toEqual([expect.objectContaining({ level: "warn", kind: "ai" })]);
      const saved = await db.sql.query<{ metered: boolean; minutes: number; scoring_source: string }>(
        "select metered, minutes, scoring_source from attempts where id = $1",
        [attempt.id],
      );
      expect(saved).toEqual([{ metered: true, minutes: 2, scoring_source: "keyword" }]);
      const ledger = await db.sql.query<{ pool: string; minutes: number }>("select pool, minutes from usage_ledger where attempt_id = $1", [attempt.id]);
      expect(ledger).toEqual([{ pool: "demo", minutes: 2 }]);
    } finally {
      setClockForTests(null);
      stdout.mockRestore();
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    }
  });
});

describe("AC-6 per-IP OTP limit (AD-R2-24)", () => {
  it("allows 60 code issues from one IP in an hour and refuses the 61st (OQ-54)", async () => {
    for (let i = 0; i < 60; i++) {
      expect(await checkOtpIp("4.4.4.4", at(i * 10))).toEqual({ ok: true });
      await recordOtpIp("4.4.4.4", at(i * 10));
    }
    expect(await checkOtpIp("4.4.4.4", at(3599))).toEqual({ ok: false });
    expect(await checkOtpIp("5.5.5.5", at(3599))).toEqual({ ok: true });
    // The first issue (at 0 s) leaves the 3600 s window.
    expect(await checkOtpIp("4.4.4.4", at(3600))).toEqual({ ok: true });
  });

  it("checking records nothing; only recordOtpIp adds a hit", async () => {
    for (let i = 0; i < 20; i++) expect(await checkOtpIp("6.6.6.6", at(i))).toEqual({ ok: true });
    expect(await hits("ip:6.6.6.6:otp")).toBe(0);
    await recordOtpIp("6.6.6.6", at(30));
    expect(await hits("ip:6.6.6.6:otp")).toBe(1);
  });
});
