import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as attemptsPost } from "../src/app/api/attempts/route";
import { POST as callsStart } from "../src/app/api/calls/start/route";
import { hashSessionToken, SESSION_COOKIE } from "../src/lib/server/auth/context";
import { createBusinessWithOwner } from "../src/lib/server/db/businesses";
import { createTestDb, setClockForTests, type TestDb } from "./helpers/testDb";

// Spec OQ-52: per-IP cap on demo minutes, bucket `ip:<ip>:demomin`, 30 hits (metered minutes) per 86400 s, demo
// businesses only. POST /api/attempts checks only minutes already used; POST /api/calls/start refuses at 30.

const SEED_TIME = new Date("2026-12-10T06:30:00Z");
const T0 = new Date("2026-12-15T06:30:00Z");
const IP = "203.0.113.7";
const OTHER_IP = "198.51.100.9";
const DEMO = { biz: "hotel-kesar", staffId: "staff-ravi", situationId: "sit-early-checkin", personaId: "p-emma" };
const STAFF_ID = "usr_00000000000000c1";
const STAFF_TOKEN = "demo-cap-staff-token";

let db: TestDb;
let keyed: { bizId: string; situationId: string; personaId: string };
let lines: string[];

beforeAll(async () => {
  db = await createTestDb({ now: SEED_TIME });
  const created = await createBusinessWithOwner(
    db.sql,
    { name: "Cap Hotel", type: "hotel", customTypeName: null, plan: "lite", phone: "9876500001", email: "cap@example.com", pinHash: "x", noticeVersion: "1", consentedAt: SEED_TIME },
    SEED_TIME,
  );
  if ("error" in created) throw new Error(created.error);
  const bizId = created.business.id;
  await db.sql.query(
    `insert into users (id, business_id, role, name, role_key, phone, email, created_at)
     values ($1, $2, 'staff', 'Asha', 'front_desk', '9000000031', null, $3)`,
    [STAFF_ID, bizId, SEED_TIME],
  );
  await db.sql.query("insert into consents (user_id, notice_version, consented_at) values ($1, '1', $2)", [STAFF_ID, SEED_TIME]);
  await db.sql.query(
    "insert into sessions (token_hash, user_id, business_id, staff_mode, created_at, expires_at) values ($1, $2, $3, false, $4, $5)",
    [hashSessionToken(STAFF_TOKEN), STAFF_ID, bizId, SEED_TIME, new Date("2100-01-01T00:00:00Z")],
  );
  const [p] = await db.sql.query<{ situation_id: string; id: string }>(
    "select p.situation_id, p.id from personas p join situations s on s.id = p.situation_id where s.business_id = $1 limit 1",
    [bizId],
  );
  keyed = { bizId, situationId: p.situation_id, personaId: p.id };
});

afterAll(async () => {
  await db.close();
  vi.restoreAllMocks();
});

beforeEach(async () => {
  lines = [];
  vi.spyOn(process.stdout, "write").mockImplementation((chunk: string | Uint8Array) => {
    lines.push(String(chunk));
    return true;
  });
  for (const k of ["STT_PROVIDER", "TTS_PROVIDER", "LLM_PROVIDER", "LLM_MODEL", "OPENAI_API_KEY", "ANTHROPIC_API_KEY"]) vi.stubEnv(k, "");
  await db.sql.query("delete from attempts");
  await db.sql.query("delete from usage_ledger");
  await db.sql.query("delete from rate_limit_hits");
  setClockForTests(T0);
});

const later = (ms: number) => new Date(T0.getTime() + ms);

function body(durationSec: number, metered: boolean, ids: { staffId: string; situationId: string; personaId: string } = DEMO) {
  return {
    staffId: ids.staffId,
    situationId: ids.situationId,
    personaId: ids.personaId,
    lang: "hinglish",
    mode: "demo",
    startedAt: "2026-12-15T06:00:00.000Z",
    endedAt: "2026-12-15T06:05:00.000Z",
    durationSec,
    endReason: "end_button",
    pushToTalkUsed: false,
    turns: [
      {
        id: "t1", speaker: "staff", text: "namaste", textDeva: null, status: "ok", kind: "staff", atMs: 0, durationMs: 0,
        confidence: null, sttSource: metered ? "sarvam" : "browser", replySource: null, ttsSource: null,
      },
    ],
  };
}

function headers(ip: string, token?: string): Record<string, string> {
  const h: Record<string, string> = { "content-type": "application/json", "x-forwarded-for": ip };
  if (token) h.cookie = `${SESSION_COOKIE}=${token}`;
  return h;
}

function attempt(durationSec: number, metered: boolean, ip = IP): Promise<Response> {
  return attemptsPost(
    new Request(`http://localhost/api/attempts?biz=${DEMO.biz}`, { method: "POST", headers: headers(ip), body: JSON.stringify(body(durationSec, metered)) }),
  );
}

function start(ip = IP): Promise<Response> {
  const { staffId, situationId, personaId } = DEMO;
  return callsStart(
    new Request(`http://localhost/api/calls/start?biz=${DEMO.biz}`, { method: "POST", headers: headers(ip), body: JSON.stringify({ staffId, situationId, personaId }) }),
  );
}

const count = async (table: string) => (await db.sql.query<{ n: number }>(`select count(*)::int as n from ${table}`))[0].n;
const hits = async (ip = IP) =>
  (await db.sql.query<{ n: number }>("select count(*)::int as n from rate_limit_hits where bucket = $1", [`ip:${ip}:demomin`]))[0].n;

// 28 metered minutes from IP: five 5-minute attempts, then a 3-minute one.
async function use28(): Promise<void> {
  for (let i = 0; i < 5; i++) expect((await attempt(300, true)).status).toBe(200);
  expect((await attempt(180, true)).status).toBe(200);
}

// 33 metered minutes from IP: 28, then a 5-minute attempt that takes it past 30.
async function use33(): Promise<void> {
  await use28();
  expect((await start()).status).toBe(200);
  expect((await attempt(300, true)).status).toBe(200);
}

describe("spec OQ-52 per-IP demo minutes cap", () => {
  it("counts one hit per metered minute and saves the call that takes the IP past 30", async () => {
    await use33();
    expect(await hits()).toBe(33);
    expect(await count("attempts")).toBe(7);
  });

  it("over the cap: attempt gets 429 rate_limited with no attempt, ledger row or hit; call start gets 429", async () => {
    await use33();
    const attempts = await count("attempts");
    const ledger = await count("usage_ledger");
    const res = await attempt(60, true);
    expect(res.status).toBe(429);
    expect((await res.json()).error.code).toBe("rate_limited");
    expect(await count("attempts")).toBe(attempts);
    expect(await count("usage_ledger")).toBe(ledger);
    expect(await hits()).toBe(33);
    const s = await start();
    expect(s.status).toBe(429);
    expect((await s.json()).error.code).toBe("rate_limited");
    expect(lines.some((l) => l.includes('"event":"rate_limited"') && l.includes('"kind":"demo"'))).toBe(true);
  });

  it("over the cap: an unmetered attempt from that IP is saved and not counted", async () => {
    await use33();
    expect((await attempt(300, false)).status).toBe(200);
    expect(await hits()).toBe(33);
  });

  it("another IP is not affected", async () => {
    await use33();
    expect((await start(OTHER_IP)).status).toBe(200);
    expect((await attempt(60, true, OTHER_IP)).status).toBe(200);
  });

  it("a keyed (non-demo) business from that IP is not affected", async () => {
    await use33();
    const s = await callsStart(
      new Request(`http://localhost/api/calls/start`, {
        method: "POST",
        headers: headers(IP, STAFF_TOKEN),
        body: JSON.stringify({ staffId: STAFF_ID, situationId: keyed.situationId, personaId: keyed.personaId }),
      }),
    );
    expect(s.status).toBe(200);
    const a = await attemptsPost(
      new Request(`http://localhost/api/attempts`, {
        method: "POST",
        headers: headers(IP, STAFF_TOKEN),
        body: JSON.stringify(body(300, true, { staffId: STAFF_ID, situationId: keyed.situationId, personaId: keyed.personaId })),
      }),
    );
    expect(a.status).toBe(200);
    expect(await hits()).toBe(33);
  });

  it("24 hours after the hits both routes are allowed again", async () => {
    await use33();
    setClockForTests(later(86_400_000));
    expect((await start()).status).toBe(200);
    expect((await attempt(60, true)).status).toBe(200);
  });
});
