import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as attempts } from "../src/app/api/attempts/route";
import { POST as callsStart } from "../src/app/api/calls/start/route";
import { GET as exportCsv } from "../src/app/api/export/route";
import { GET as me } from "../src/app/api/me/route";
import { POST as loginStart } from "../src/app/api/auth/login/start/route";
import { POST as loginVerify } from "../src/app/api/auth/login/verify/route";
import { POST as signupComplete } from "../src/app/api/auth/signup/complete/route";
import { POST as signupStart } from "../src/app/api/auth/signup/start/route";
import { POST as signupVerify } from "../src/app/api/auth/signup/verify/route";
import { POST as emailStart } from "../src/app/api/owner/email/start/route";
import { POST as emailVerify } from "../src/app/api/owner/email/verify/route";
import { POST as enterStaffMode } from "../src/app/api/session/staff-mode/route";
import { POST as exitStaffMode } from "../src/app/api/session/staff-mode/exit/route";
import { setSqlForTests, type Sql } from "../src/lib/server/db/client";
import { setAfterResponseForTests } from "../src/lib/server/http";
import { BACKUP_PREFIX, runBackup, setBlobStoreForTests, type BlobEntry, type BlobStore } from "../src/lib/server/jobs/backup";
import { createTestDb, setClockForTests, type TestDb } from "./helpers/testDb";

// Regression tests for review.md round 1: B-1 (OTP lock under parallel verify), B-2 (PIN lock under parallel exit),
// M-1 / OQ-48 (durationSec bound), N-1 / OQ-49 (CSV formula prefix), N-2 / OQ-50 (142-hour backup retention),
// N-3 (malformed cookie), N-4 (parallel signup completion).

const T0 = new Date("2026-12-10T06:30:00Z");
let db: TestDb;
let clock = T0.getTime();
let ipSeq = 0;

type Res = { status: number; json: any; cookies: string[] };

async function call(
  handler: (r: Request) => Promise<Response>,
  path: string,
  opts: { body?: unknown; cookie?: string; method?: string; ip?: string } = {},
): Promise<Res> {
  const headers: Record<string, string> = { "x-forwarded-for": opts.ip ?? `10.9.${Math.floor(++ipSeq / 250)}.${ipSeq % 250}` };
  if (opts.body !== undefined) headers["content-type"] = "application/json";
  if (opts.cookie) headers.cookie = opts.cookie;
  const res = await handler(
    new Request(`http://localhost${path}`, {
      method: opts.method ?? "POST",
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    }),
  );
  const text = await res.text();
  return { status: res.status, json: text ? JSON.parse(text) : null, cookies: res.headers.getSetCookie() };
}

function cookieValue(cookies: string[], name: string): string {
  const c = cookies.find((x) => x.startsWith(`${name}=`));
  if (!c) throw new Error(`no ${name} cookie`);
  return c.split(";")[0];
}

async function count(sql: string, params: unknown[] = []): Promise<number> {
  return (await db.sql.query<{ n: number }>(sql, params))[0].n;
}

async function signupTicket(phone: string): Promise<string> {
  const s = await call(signupStart, "/api/auth/signup/start", { body: { phone, email: `${phone}@example.com`, consent: true, noticeVersion: "1" } });
  expect(s.status).toBe(200);
  const v = await call(signupVerify, "/api/auth/signup/verify", { body: { phone, code: s.json.demoCode } });
  expect(v.status).toBe(200);
  return cookieValue(v.cookies, "abhyaas_signup");
}

async function signupOwner(phone: string, pin: string): Promise<{ cookie: string; businessId: string }> {
  const ticket = await signupTicket(phone);
  const c = await call(signupComplete, "/api/auth/signup/complete", {
    body: { businessName: "Review Shop", type: "retail", customTypeName: null, plan: "starter", pin },
    cookie: ticket,
  });
  expect(c.status).toBe(200);
  return { cookie: cookieValue(c.cookies, "abhyaas_session"), businessId: c.json.business.id };
}

function wrongCodes(code: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => String((Number(code) + 1 + i) % 1_000_000).padStart(6, "0"));
}

// 20 wrong codes then the right one, all at once. Expect 5 otp_wrong, every other request 429 otp_locked, the right
// code included.
function expectLockHeld(res: Res[]): void {
  const codes = res.map((r) => r.json?.error?.code ?? `ok:${r.status}`);
  expect(codes.filter((c) => c === "otp_wrong")).toHaveLength(5);
  expect(codes.filter((c) => c === "otp_locked")).toHaveLength(16);
  expect(res[20].status).toBe(429);
  expect(res[20].json.error.code).toBe("otp_locked");
}

beforeEach(async () => {
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  clock = T0.getTime();
  db = await createTestDb({ now: T0 });
  setClockForTests(() => new Date(clock));
  setAfterResponseForTests((task) => void task());
});
afterEach(async () => {
  setAfterResponseForTests(null);
  setBlobStoreForTests(null);
  vi.unstubAllEnvs();
  await db.close();
  vi.restoreAllMocks();
});

describe("B-1 OTP lock holds under parallel verify (R2-7.2, AC-6)", () => {
  it("login: 20 parallel wrong codes then the right code: the lock holds and no session is issued", async () => {
    const phone = "9876500001";
    await db.sql.query(
      `insert into businesses (id, name, type, plan, is_demo, created_at) values ('b1', 'B', 'retail', 'lite', false, $1)`,
      [T0],
    );
    await db.sql.query(
      `insert into users (id, business_id, role, phone, email, pin_hash, created_at) values ('u1', 'b1', 'owner', $1, 'a@example.com', 'scrypt$x$y', $2)`,
      [phone, T0],
    );
    const s = await call(loginStart, "/api/auth/login/start", { body: { phone } });
    const code = s.json.demoCode as string;
    const reqs = wrongCodes(code, 20).map((c) => call(loginVerify, "/api/auth/login/verify", { body: { phone, code: c } }));
    reqs.push(call(loginVerify, "/api/auth/login/verify", { body: { phone, code } }));
    const res = await Promise.all(reqs);
    expectLockHeld(res);
    expect(res[20].cookies.some((c) => c.startsWith("abhyaas_session="))).toBe(false);
    expect(await count("select count(*)::int as n from sessions where user_id = 'u1'")).toBe(0);
  });

  it("signup verify: the lock holds and no ticket is issued", async () => {
    const phone = "9876500002";
    const s = await call(signupStart, "/api/auth/signup/start", { body: { phone, email: "s@example.com", consent: true, noticeVersion: "1" } });
    const code = s.json.demoCode as string;
    const reqs = wrongCodes(code, 20).map((c) => call(signupVerify, "/api/auth/signup/verify", { body: { phone, code: c } }));
    reqs.push(call(signupVerify, "/api/auth/signup/verify", { body: { phone, code } }));
    const res = await Promise.all(reqs);
    expectLockHeld(res);
    expect(await count("select count(*)::int as n from signup_tickets where phone = $1", [phone])).toBe(0);
  });

  it("owner email change verify: the lock holds and the email is not changed", async () => {
    const phone = "9876500003";
    const { cookie } = await signupOwner(phone, "1234");
    const s = await call(emailStart, "/api/owner/email/start", { body: { email: "new@example.com" }, cookie });
    const code = s.json.demoCode as string;
    const reqs = wrongCodes(code, 20).map((c) => call(emailVerify, "/api/owner/email/verify", { body: { code: c }, cookie }));
    reqs.push(call(emailVerify, "/api/owner/email/verify", { body: { code }, cookie }));
    const res = await Promise.all(reqs);
    expectLockHeld(res);
    expect(await count("select count(*)::int as n from users where phone = $1 and email = 'new@example.com'", [phone])).toBe(0);
  });
});

describe("B-2 PIN lock holds under parallel staff-mode exit (R2-7.5, AC-14)", () => {
  it("30 parallel guesses, the right PIN among those after the threshold: the lock holds", async () => {
    const { cookie } = await signupOwner("9876500011", "4321");
    expect((await call(enterStaffMode, "/api/session/staff-mode", { cookie })).status).toBe(200);
    const pins = Array.from({ length: 30 }, (_, i) => String(4300 + i)); // 4321 is index 21
    const res = await Promise.all(pins.map((pin) => call(exitStaffMode, "/api/session/staff-mode/exit", { body: { pin }, cookie })));
    const codes = res.map((r) => r.json?.error?.code ?? `ok:${r.status}`);
    expect(codes.filter((c) => c === "pin_wrong")).toHaveLength(5);
    expect(codes.filter((c) => c === "pin_locked")).toHaveLength(25);
    expect(res[21].status).toBe(429);
    expect((await call(me, "/api/me", { method: "GET", cookie })).json.context).toBe("staffMode");
  });
});

describe("M-1 / OQ-48 durationSec is a finite number from 0 to 300", () => {
  const ids = { staffId: "staff-ravi", situationId: "sit-early-checkin", personaId: "p-emma" };
  const body = (durationSec: number) => ({
    ...ids,
    lang: "en",
    mode: "demo",
    startedAt: T0.toISOString(),
    endedAt: T0.toISOString(),
    durationSec,
    endReason: "end_button",
    pushToTalkUsed: false,
    turns: [
      { id: "t1", speaker: "staff", text: "hello", textDeva: null, status: "ok", kind: "staff", atMs: 0, durationMs: 1, confidence: null, sttSource: "sarvam", replySource: null, ttsSource: null },
    ],
  });

  it("300 gives 200 and meters 5 minutes", async () => {
    await db.sql.query("delete from usage_ledger");
    const r = await call(attempts, "/api/attempts?biz=hotel-kesar", { body: body(300) });
    expect(r.status).toBe(200);
    expect(await db.sql.query("select pool, minutes from usage_ledger")).toEqual([{ pool: "demo", minutes: 5 }]);
  });

  it("300.001, 18000, 1e11 and -1 give 400 bad_request with no attempt and no ledger row", async () => {
    await db.sql.query("delete from usage_ledger");
    const before = await count("select count(*)::int as n from attempts");
    for (const d of [300.001, 18000, 1e11, -1]) {
      const r = await call(attempts, "/api/attempts?biz=hotel-kesar", { body: body(d) });
      expect(r.status, String(d)).toBe(400);
      expect(r.json.error.code).toBe("bad_request");
    }
    expect(await count("select count(*)::int as n from attempts")).toBe(before);
    expect(await count("select count(*)::int as n from usage_ledger")).toBe(0);
  });

  it("after the 18000 request, calls/start in a demo business is not 409 minutes_used_up", async () => {
    await db.sql.query("delete from usage_ledger");
    await call(attempts, "/api/attempts?biz=hotel-kesar", { body: body(18000) });
    const s = await call(callsStart, "/api/calls/start?biz=hotel-kesar", { body: ids });
    expect(s.status).toBe(200);
  });
});

describe("N-1 / OQ-49 CSV formula prefix", () => {
  let n = 0;
  async function insertAttempt(staffId: string, situationId: string, personaId: string): Promise<void> {
    n += 1;
    await db.sql.query(
      `insert into attempts (id, business_id, staff_id, situation_id, persona_id, lang, mode, started_at, ended_at,
         duration_sec, end_reason, push_to_talk_used, turns, result, score, passed, feedback, scoring_source, metered,
         minutes, created_at)
       values ($1, 'hotel-kesar', $2, $3, $4, 'hinglish', 'demo', $5, $5, 61, 'end_button', false, '[]',
         '{}', 70, true, '{"text":"x","lang":"hinglish"}', 'keyword', false, 0, $5)`,
      [`att_rv1_${n}`, staffId, situationId, personaId, new Date(T0.getTime() + n * 1000)],
    );
  }

  it("prefixes ' to staff, situation and persona values starting with = + - @ tab or CR, before quoting", async () => {
    await db.sql.query("delete from attempts where business_id = 'hotel-kesar'");
    await db.sql.query(
      `update situations set content = jsonb_set(content, '{title,en}', to_jsonb($1::text)) where business_id = 'hotel-kesar' and id = 'sit-early-checkin'`,
      ['=HYPERLINK("http://x","click")'],
    );
    const staff = [
      ["staff-ravi", "+1"],
      ["staff-pooja", "-a"],
    ];
    for (const [id, name] of staff) await db.sql.query("update users set name = $2 where id = $1", [id, name]);
    await insertAttempt("staff-ravi", "sit-early-checkin", "p-emma");
    await insertAttempt("staff-pooja", "sit-early-checkin", "p-emma");
    let text = await (await exportCsv(new Request("http://localhost/api/export?biz=hotel-kesar&from=2026-12-10&to=2026-12-10"))).text();
    let lines = text.split("\r\n");
    expect(lines[0]).toBe("staff,situation,persona,score,pass,date,duration_sec");
    expect(lines[1].startsWith(`'+1,"'=HYPERLINK(""http://x"",""click"")",`)).toBe(true);
    expect(lines[2].startsWith("'-a,")).toBe(true);
    expect(lines[1].endsWith(",70,true,2026-12-10T12:00:01+05:30,61")).toBe(true);

    await db.sql.query("update users set name = '@a' where id = 'staff-ravi'");
    await db.sql.query("update users set name = 'Ravi' where id = 'staff-pooja'");
    text = await (await exportCsv(new Request("http://localhost/api/export?biz=hotel-kesar&from=2026-12-10&to=2026-12-10"))).text();
    lines = text.split("\r\n");
    expect(lines[1].startsWith("'@a,")).toBe(true);
    expect(lines[2].startsWith("Ravi,")).toBe(true);
  });
});

describe("N-2 / OQ-50 backup retention of 142 hours", () => {
  const HOUR = 3_600_000;
  class FakeBlob implements BlobStore {
    files = new Map<string, Date>();
    async put(pathname: string, _body: Buffer, _token: string) {
      this.files.set(pathname, new Date(0));
    }
    async list(_prefix: string, _token: string): Promise<BlobEntry[]> {
      return [...this.files].map(([pathname, uploadedAt]) => ({ pathname, url: pathname, uploadedAt }));
    }
    async del(url: string, _token: string) {
      this.files.delete(url);
    }
  }

  async function survives(uploadedAt: Date, jobAt: Date): Promise<boolean> {
    const blob = new FakeBlob();
    const path = `${BACKUP_PREFIX}abhyaas-old.bak`;
    blob.files.set(path, uploadedAt);
    setBlobStoreForTests(blob);
    vi.stubEnv("BACKUP_ENCRYPTION_KEY", randomBytes(32).toString("base64"));
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "fake-token");
    await runBackup(jobAt, db.sql);
    return blob.files.has(path);
  }

  it("a backup uploaded at T is kept at T + 142 h and deleted at T + 142 h + 1 ms", async () => {
    const T = new Date("2026-12-01T00:29:00Z");
    expect(await survives(T, new Date(T.getTime() + 142 * HOUR))).toBe(true);
    expect(await survives(T, new Date(T.getTime() + 142 * HOUR + 1))).toBe(false);
  });

  it("a backup uploaded at 05:59 IST on day 0 is deleted by a job at 05:00 IST on day 6", async () => {
    expect(await survives(new Date("2026-12-01T00:29:00Z"), new Date("2026-12-06T23:30:00Z"))).toBe(false);
  });
});

describe("N-3 malformed cookie", () => {
  it("abhyaas_session=% gives 401, not 500", async () => {
    const r = await call(me, "/api/me", { method: "GET", cookie: "abhyaas_session=%" });
    expect(r.status).toBe(401);
  });

  it("abhyaas_signup=% at signup complete gives 401, not 500", async () => {
    const r = await call(signupComplete, "/api/auth/signup/complete", {
      body: { businessName: "X", type: "retail", customTypeName: null, plan: "lite", pin: "1234" },
      cookie: "abhyaas_signup=%",
    });
    expect(r.status).toBe(401);
  });
});

describe("N-4 parallel signup completion for one phone", () => {
  it("the second completion gets 409 phone_in_use, not 500", async () => {
    const phone = "9876500021";
    const t1 = await signupTicket(phone);
    const t2 = await signupTicket(phone);
    // Simulates read committed: the second transaction's phone count does not see the first one's owner (in
    // Postgres it is not yet committed; PGlite runs transactions one at a time, so the count is faked to 0).
    const real = db.sql;
    const hideCount = (tx: Sql): Sql => ({
      query: async <T,>(text: string, params?: unknown[]) =>
        text.startsWith("select count(*)::int as n from users where phone") ? ([{ n: 0 }] as T[]) : tx.query<T>(text, params),
      exec: (text) => tx.exec(text),
      tx: (fn) => tx.tx((inner) => fn(hideCount(inner))),
    });
    setSqlForTests({ query: real.query, exec: real.exec, tx: (fn) => real.tx((tx) => fn(hideCount(tx))) });
    const complete = (cookie: string) =>
      call(signupComplete, "/api/auth/signup/complete", {
        body: { businessName: "Race", type: "retail", customTypeName: null, plan: "lite", pin: "1234" },
        cookie,
      });
    const [a, b] = await Promise.all([complete(t1), complete(t2)]);
    setSqlForTests(real);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    expect((a.status === 409 ? a : b).json.error.code).toBe("phone_in_use");
    expect(await count("select count(*)::int as n from users where phone = $1", [phone])).toBe(1);
    expect(await count("select count(*)::int as n from businesses where name = 'Race'")).toBe(1);
  });
});
