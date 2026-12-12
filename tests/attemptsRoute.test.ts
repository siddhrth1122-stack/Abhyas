import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "../src/app/api/attempts/route";
import { seedDb } from "../src/lib/seed/seed";
import { createTestDb, setClockForTests, type TestDb } from "./helpers/testDb";

// PM-58: POST /api/attempts returns `feedbackTts` next to `attempt` (null with keyword scoring); it is not stored.
// PM-63: total turn text limit. Round 2: pass mark 60 stored, metering and the usage ledger row (architecture R2-10,
// AD-R2-9), never refused for minutes (AC-36), and over the AI limit the attempt is still saved with keyword scoring,
// no 429 (spec OQ-34, AC-19).

const limit = vi.hoisted(() => ({ ai: true, calls: 0 }));
vi.mock("../src/lib/server/rateLimit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/lib/server/rateLimit")>()),
  tryConsumeAiForScoring: async () => {
    limit.calls += 1;
    return limit.ai;
  },
}));

let db: TestDb;
let lines: string[];
beforeEach(async () => {
  lines = [];
  vi.spyOn(process.stdout, "write").mockImplementation((chunk: string | Uint8Array) => {
    lines.push(String(chunk));
    return true;
  });
  for (const k of ["STT_PROVIDER", "TTS_PROVIDER", "LLM_PROVIDER", "LLM_MODEL", "OPENAI_API_KEY", "ANTHROPIC_API_KEY"]) vi.stubEnv(k, "");
  limit.ai = true;
  limit.calls = 0;
  db = await createTestDb();
});
afterEach(async () => {
  await db.close();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const turn = (id: string, text: string, over: Record<string, unknown> = {}) => ({
  id, speaker: "staff", text, textDeva: null, status: "ok", kind: "staff", atMs: 0, durationMs: 0,
  confidence: null, sttSource: "browser", replySource: null, ttsSource: null, ...over,
});

function attemptBody(over: Record<string, unknown> = {}) {
  const situation = seedDb.situations[0];
  return {
    staffId: seedDb.staff[0].id,
    situationId: situation.id,
    personaId: situation.personas[0].id,
    lang: "hinglish",
    mode: "demo",
    startedAt: "2026-11-29T00:00:00.000Z",
    endedAt: "2026-11-29T00:01:00.000Z",
    durationSec: 60,
    endReason: "end_button",
    pushToTalkUsed: false,
    turns: [] as unknown[],
    ...over,
  };
}
const post = (b: unknown) =>
  POST(new Request("http://x/api/attempts?biz=hotel-kesar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }));
const list = async () => ((await (await GET(new Request("http://x/api/attempts?biz=hotel-kesar"))).json()) as { attempts: { id: string }[] }).attempts;
const count = async () => (await list()).length;

describe("POST /api/attempts feedbackTts", () => {
  it("is null with keyword scoring and not part of the saved attempt", async () => {
    const res = await post(attemptBody());
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toHaveProperty("feedbackTts", null);
    expect(json.attempt).not.toHaveProperty("feedbackTts");
  });
});

// PM-63 (spec-clarifications 10.3): total turn text limit; an over-limit attempt stores nothing.
describe("PM-63 size limit on POST /api/attempts", () => {
  const sized = (total: number) => attemptBody({ turns: [turn("t1", "a".repeat(50_000)), turn("t2", "b".repeat(total - 50_000))] });

  it("turn text adding up to 100,001 characters gets 400 bad_request and stores nothing (L-1, L-2)", async () => {
    const before = await count();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const res = await post(sized(100_001));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: { code: "bad_request", message: "Invalid attempt." } });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(await count()).toBe(before);
  });

  it("turn text adding up to exactly 100,000 characters is saved as today (L-3)", async () => {
    const before = await count();
    const res = await post(sized(100_000));
    expect(res.status).toBe(200);
    expect(await count()).toBe(before + 1);
  });
});

describe("saved attempt (Round 2)", () => {
  it("is stored in the business with score, passed (60), customerLang null, and listed newest first", async () => {
    const res = await post(attemptBody());
    const { attempt } = await res.json();
    expect(attempt.id).toMatch(/^att_[0-9a-f]{16}$/);
    const [row] = await db.sql.query<{ business_id: string; score: number; passed: boolean; customer_lang: string | null; metered: boolean; minutes: number }>(
      "select business_id, score, passed, customer_lang, metered, minutes from attempts where id = $1",
      [attempt.id],
    );
    expect(row).toEqual({ business_id: "hotel-kesar", score: attempt.result.score, passed: attempt.result.score >= 60, customer_lang: null, metered: false, minutes: 0 });
    const listed = await list();
    expect(listed[0]).toEqual({ ...attempt, customerLang: null });
  });

  it("an unknown staff, situation or persona gives 400 (R1 AD-2)", async () => {
    for (const over of [{ staffId: "staff-nobody" }, { situationId: "sit-nobody" }, { personaId: "p-nobody" }]) {
      expect((await post(attemptBody(over))).status).toBe(400);
    }
  });

  it("a metered call writes minutes and one demo-pool ledger row in the IST month of the server save time (AD-R2-9)", async () => {
    setClockForTests(new Date("2026-12-31T18:30:00Z")); // 1 Jan 2027 00:00 IST
    const turns = [turn("t1", "namaste", { sttSource: "sarvam" })];
    const { attempt } = await (await post(attemptBody({ turns, durationSec: 61 }))).json();
    const [row] = await db.sql.query<{ metered: boolean; minutes: number }>("select metered, minutes from attempts where id = $1", [attempt.id]);
    expect(row).toEqual({ metered: true, minutes: 2 });
    const ledger = await db.sql.query("select pool, business_id, attempt_id, month, minutes from usage_ledger");
    expect(ledger).toEqual([{ pool: "demo", business_id: "hotel-kesar", attempt_id: attempt.id, month: "2027-01", minutes: 2 }]);
  });

  it("a call that is not metered writes no ledger row", async () => {
    await post(attemptBody({ turns: [turn("t1", "namaste")], durationSec: 300 }));
    expect(await db.sql.query("select * from usage_ledger")).toEqual([]);
  });

  it("AC-36: is saved even when the month's minutes are used up", async () => {
    setClockForTests(new Date("2026-12-10T06:30:00Z"));
    await db.sql.query("insert into usage_ledger (pool, business_id, month, minutes, created_at) values ('demo', 'hotel-kesar', '2026-12', 1500, now())");
    const res = await post(attemptBody({ turns: [turn("t1", "namaste", { sttSource: "sarvam" })] }));
    expect(res.status).toBe(200);
  });
});

describe("spec OQ-34, AC-19: LLM scoring over the AI limit", () => {
  function keyed() {
    vi.stubEnv("LLM_PROVIDER", "openai");
    vi.stubEnv("LLM_MODEL", "test-model");
    vi.stubEnv("OPENAI_API_KEY", "sk-test-invalid");
  }

  it("saves with keyword scoring, logs rate_limited and answers 200 without calling the LLM", async () => {
    keyed();
    limit.ai = false;
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const res = await post(attemptBody({ turns: [turn("t1", "sorry sir")] }));
    expect(res.status).toBe(200);
    expect((await res.json()).attempt.scoringSource).toBe("keyword");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(limit.calls).toBe(1);
    const events = lines.map((l) => JSON.parse(l)).filter((l) => l.event === "rate_limited");
    expect(events).toEqual([expect.objectContaining({ level: "warn", kind: "ai" })]);
    expect(await count()).toBe(8); // Pooja's 7 seeded attempts plus this one
  });

  it("takes no AI hit when the LLM is not active", async () => {
    await post(attemptBody());
    expect(limit.calls).toBe(0);
  });
});
