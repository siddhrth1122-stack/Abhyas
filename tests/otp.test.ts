import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// The per-IP limiter is replaced by spies here (its body is WP-E's): these tests check that WP-C checks the IP limit
// and records exactly one hit per issued code, never on a refusal (AD-R2-24). tests/auth.test.ts uses the real one.
const ipLimit = vi.hoisted(() => ({
  check: vi.fn(async (_ip: string, _now: Date): Promise<{ ok: true } | { ok: false }> => ({ ok: true })),
  record: vi.fn(async (_ip: string, _now: Date): Promise<void> => undefined),
}));
vi.mock("../src/lib/server/rateLimit", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/lib/server/rateLimit")>()),
  checkOtpIp: ipLimit.check,
  recordOtpIp: ipLimit.record,
}));

import { POST as loginStart } from "../src/app/api/auth/login/start/route";
import { POST as loginVerify } from "../src/app/api/auth/login/verify/route";
import { POST as loginResend } from "../src/app/api/auth/login/resend/route";
import { POST as signupStart } from "../src/app/api/auth/signup/start/route";
import { POST as signupResend } from "../src/app/api/auth/signup/resend/route";
import { OTP_EMAIL_BODY, OTP_EMAIL_SUBJECT } from "../src/lib/server/auth/otpSender";
import { setAfterResponseForTests } from "../src/lib/server/http";
import { createTestDb, setClockForTests, type TestDb } from "./helpers/testDb";

// AC-6 (OTP rules with a fake clock), AC-7 (Brevo sender with a fake fetch), AD-R2-24 (when an IP hit is recorded).

const T0 = new Date("2026-12-10T06:30:00Z");
const OWNER_PHONE = "9876500001";
const OWNER_EMAIL = "owner1@example.com";
const STAFF_NO_EMAIL = "9876500002";
const UNREGISTERED = "9876500099";

let db: TestDb;
let logLines: string[] = [];
let pending: Promise<void>[] = [];
let clock = T0.getTime();

function at(ms: number) {
  clock = T0.getTime() + ms;
}

async function call(handler: (r: Request) => Promise<Response>, path: string, body: unknown, ip = "10.0.0.1") {
  const res = await handler(
    new Request(`http://localhost${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": ip },
      body: JSON.stringify(body),
    }),
  );
  const text = await res.text();
  return { status: res.status, text, json: text ? JSON.parse(text) : null };
}

async function count(sql: string, params: unknown[] = []): Promise<number> {
  return (await db.sql.query<{ n: number }>(sql, params))[0].n;
}

beforeAll(async () => {
  vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
    logLines.push(String(chunk));
    return true;
  });
  db = await createTestDb({ now: T0 });
  await db.sql.query(
    `insert into businesses (id, name, type, plan, is_demo, created_at) values ('biz_otp', 'Otp Biz', 'retail', 'lite', false, $1)`,
    [T0],
  );
  await db.sql.query(
    `insert into users (id, business_id, role, phone, email, pin_hash, created_at)
     values ('usr_owner1', 'biz_otp', 'owner', $1, $2, 'scrypt$x$y', $3)`,
    [OWNER_PHONE, OWNER_EMAIL, T0],
  );
  await db.sql.query(
    `insert into users (id, business_id, role, name, role_key, phone, email, created_at)
     values ('usr_staff1', 'biz_otp', 'staff', 'Asha', 'cashier', $1, null, $2)`,
    [STAFF_NO_EMAIL, T0],
  );
});
afterAll(async () => {
  setAfterResponseForTests(null);
  await db.close();
  vi.restoreAllMocks();
});
beforeEach(async () => {
  clock = T0.getTime();
  setClockForTests(() => new Date(clock));
  setAfterResponseForTests((task) => {
    pending.push(task());
  });
  pending = [];
  logLines = [];
  ipLimit.check.mockClear();
  ipLimit.record.mockClear();
  ipLimit.check.mockImplementation(async () => ({ ok: true }));
  await db.sql.query("delete from otp_challenges");
  await db.sql.query("delete from otp_phone_state");
  for (const k of ["OTP_MODE", "VERCEL", "BREVO_API_KEY", "OTP_EMAIL_FROM"]) vi.stubEnv(k, "");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("AC-6 OTP rules (demo mode, fake clock)", () => {
  it("rejects a code after 5 minutes as otp_expired, without counting it as wrong", async () => {
    const start = await call(loginStart, "/api/auth/login/start", { phone: OWNER_PHONE });
    expect(start.status).toBe(200);
    at(5 * 60_000);
    const v = await call(loginVerify, "/api/auth/login/verify", { phone: OWNER_PHONE, code: start.json.demoCode });
    expect(v.status).toBe(400);
    expect(v.json.error.code).toBe("otp_expired");
    expect(await count("select coalesce(sum(failed_count), 0)::int as n from otp_phone_state")).toBe(0);
  });

  it("accepts a code once and rejects it after one use", async () => {
    const start = await call(loginStart, "/api/auth/login/start", { phone: OWNER_PHONE });
    const ok = await call(loginVerify, "/api/auth/login/verify", { phone: OWNER_PHONE, code: start.json.demoCode });
    expect(ok.status).toBe(200);
    const again = await call(loginVerify, "/api/auth/login/verify", { phone: OWNER_PHONE, code: start.json.demoCode });
    expect(again.status).toBe(400);
    expect(again.json.error.code).toBe("otp_wrong");
  });

  it("only the newest code works after a resend", async () => {
    const first = await call(loginStart, "/api/auth/login/start", { phone: OWNER_PHONE });
    const second = await call(loginResend, "/api/auth/login/resend", { phone: OWNER_PHONE });
    expect(second.status).toBe(200);
    if (first.json.demoCode !== second.json.demoCode) {
      const old = await call(loginVerify, "/api/auth/login/verify", { phone: OWNER_PHONE, code: first.json.demoCode });
      expect(old.json.error.code).toBe("otp_wrong");
    }
    const ok = await call(loginVerify, "/api/auth/login/verify", { phone: OWNER_PHONE, code: second.json.demoCode });
    expect(ok.status).toBe(200);
  });

  it("refuses the 5th send for one phone within 15 minutes, and allows it after the window", async () => {
    for (let i = 0; i < 4; i++) {
      at(i * 60_000);
      expect((await call(loginStart, "/api/auth/login/start", { phone: OWNER_PHONE })).status).toBe(200);
    }
    at(4 * 60_000);
    const fifth = await call(loginResend, "/api/auth/login/resend", { phone: OWNER_PHONE });
    expect(fifth.status).toBe(429);
    expect(fifth.json.error.code).toBe("otp_send_limit");
    expect(await count("select count(*)::int as n from otp_challenges")).toBe(4);
    at(15 * 60_000 + 1);
    expect((await call(loginStart, "/api/auth/login/start", { phone: OWNER_PHONE })).status).toBe(200);
  });

  it("after 5 wrong codes even the right code is refused for 15 minutes", async () => {
    const start = await call(loginStart, "/api/auth/login/start", { phone: OWNER_PHONE });
    const right = start.json.demoCode as string;
    const wrong = right === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++) {
      const v = await call(loginVerify, "/api/auth/login/verify", { phone: OWNER_PHONE, code: wrong });
      expect(v.json.error.code).toBe("otp_wrong");
    }
    const locked = await call(loginVerify, "/api/auth/login/verify", { phone: OWNER_PHONE, code: right });
    expect(locked.status).toBe(429);
    expect(locked.json.error.code).toBe("otp_locked");
    const send = await call(loginStart, "/api/auth/login/start", { phone: OWNER_PHONE });
    expect(send.status).toBe(429);
    expect(send.json.error.code).toBe("otp_locked");
    at(15 * 60_000);
    const fresh = await call(loginStart, "/api/auth/login/start", { phone: OWNER_PHONE });
    expect(fresh.status).toBe(200);
    expect((await call(loginVerify, "/api/auth/login/verify", { phone: OWNER_PHONE, code: fresh.json.demoCode })).status).toBe(200);
  });

  it("stores no plain code: code_hash is a scrypt hash and no column holds the code", async () => {
    const start = await call(signupStart, "/api/auth/signup/start", {
      phone: UNREGISTERED,
      email: "new@example.com",
      consent: true,
      noticeVersion: "1",
    });
    const code = start.json.demoCode as string;
    expect(code).toMatch(/^[0-9]{6}$/);
    const rows = await db.sql.query<Record<string, unknown>>("select * from otp_challenges");
    expect(rows).toHaveLength(1);
    expect(String(rows[0].code_hash)).toMatch(/^scrypt\$[A-Za-z0-9_-]+\$[A-Za-z0-9_-]+$/);
    expect(JSON.stringify(rows)).not.toContain(code);
  });
});

describe("AD-R2-24 per-IP limit: check before, record only on issue", () => {
  it("a refusing IP check gives 429 otp_send_limit, writes no row and records nothing", async () => {
    ipLimit.check.mockImplementation(async () => ({ ok: false }));
    const res = await call(loginStart, "/api/auth/login/start", { phone: OWNER_PHONE });
    expect(res.status).toBe(429);
    expect(res.json.error.code).toBe("otp_send_limit");
    expect(await count("select count(*)::int as n from otp_challenges")).toBe(0);
    expect(ipLimit.record).not.toHaveBeenCalled();
  });

  it("records one hit per issued code: signup start and resend, demo login, email-mode real and silent rows", async () => {
    await call(signupStart, "/api/auth/signup/start", { phone: UNREGISTERED, email: "a@example.com", consent: true, noticeVersion: "1" });
    await call(signupResend, "/api/auth/signup/resend", { phone: UNREGISTERED });
    await call(loginStart, "/api/auth/login/start", { phone: OWNER_PHONE });
    expect(ipLimit.record).toHaveBeenCalledTimes(3);
    expect(ipLimit.record.mock.calls.every((c) => c[0] === "10.0.0.1")).toBe(true);

    vi.stubEnv("OTP_MODE", "email");
    vi.stubEnv("BREVO_API_KEY", "fake-key");
    vi.stubEnv("OTP_EMAIL_FROM", "sender@example.com");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 201 })));
    await call(loginStart, "/api/auth/login/start", { phone: "9876500011" }); // unregistered: silent row
    await call(loginStart, "/api/auth/login/start", { phone: STAFF_NO_EMAIL }); // staff without email: silent row
    expect(ipLimit.record).toHaveBeenCalledTimes(5);
    expect(ipLimit.check).toHaveBeenCalledTimes(5);
  });

  it("records nothing on refusals: 400, demo_cannot_login, otp_locked, otp_send_limit, signin_off", async () => {
    await call(loginStart, "/api/auth/login/start", { phone: "123" });
    await call(loginStart, "/api/auth/login/start", { phone: UNREGISTERED }); // 409 demo_cannot_login
    await call(loginStart, "/api/auth/login/start", { phone: STAFF_NO_EMAIL }); // 409 demo_cannot_login
    await db.sql.query("insert into otp_phone_state (phone, failed_count, locked_until) values ($1, 0, $2)", [
      OWNER_PHONE,
      new Date(T0.getTime() + 60_000),
    ]);
    expect((await call(loginStart, "/api/auth/login/start", { phone: OWNER_PHONE })).json.error.code).toBe("otp_locked");
    await db.sql.query("delete from otp_phone_state");
    for (let i = 0; i < 4; i++) await call(loginStart, "/api/auth/login/start", { phone: OWNER_PHONE });
    ipLimit.record.mockClear();
    expect((await call(loginStart, "/api/auth/login/start", { phone: OWNER_PHONE })).json.error.code).toBe("otp_send_limit");
    vi.stubEnv("VERCEL", "1");
    expect((await call(loginStart, "/api/auth/login/start", { phone: OWNER_PHONE })).status).toBe(503);
    expect(ipLimit.record).not.toHaveBeenCalled();
  });
});

describe("AC-7 email mode: Brevo with a fake fetch", () => {
  function emailMode() {
    vi.stubEnv("OTP_MODE", "email");
    vi.stubEnv("BREVO_API_KEY", "fake-brevo-key");
    vi.stubEnv("OTP_EMAIL_FROM", "sender@example.com");
  }

  it("sends the code only to the saved email with the exact subject and body; no code in response or logs", async () => {
    emailMode();
    const fetchFake = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => new Response("{}", { status: 201 }));
    vi.stubGlobal("fetch", fetchFake);
    const res = await call(loginStart, "/api/auth/login/start", { phone: OWNER_PHONE });
    expect(res.status).toBe(200);
    expect(res.text).toBe('{"ok":true}');
    await Promise.all(pending);
    expect(fetchFake).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFake.mock.calls[0];
    expect(String(url)).toBe("https://api.brevo.com/v3/smtp/email");
    expect(init?.method).toBe("POST");
    const headers = new Headers(init?.headers);
    expect(headers.get("api-key")).toBe("fake-brevo-key");
    const body = JSON.parse(String(init?.body));
    expect(Object.keys(body).sort()).toEqual(["sender", "subject", "textContent", "to"]);
    expect(body.sender).toEqual({ email: "sender@example.com" });
    expect(body.to).toEqual([{ email: OWNER_EMAIL }]);
    const code = /code is ([0-9]{6})\./.exec(body.textContent)?.[1] as string;
    expect(code).toMatch(/^[0-9]{6}$/);
    expect(body.subject).toBe(`Abhyaas code: ${code}`);
    expect(body.textContent).toBe(
      `Your Abhyaas login code is ${code}. It expires in 5 minutes. If you did not ask for it, ignore this email.`,
    );
    expect(OTP_EMAIL_SUBJECT(code)).toBe(body.subject);
    expect(OTP_EMAIL_BODY(code)).toBe(body.textContent);
    expect(res.text).not.toContain(code);
    const logs = logLines.join("");
    expect(logs).not.toContain(code);
    expect(logs).not.toContain(OWNER_PHONE);
    expect(logs).not.toContain(OWNER_EMAIL);
    expect(logs).not.toContain("fake-brevo-key");
    const v = await call(loginVerify, "/api/auth/login/verify", { phone: OWNER_PHONE, code });
    expect(v.status).toBe(200);
    expect(logLines.join("")).not.toContain(code);
  });

  it("the login request accepts no email field", async () => {
    emailMode();
    vi.stubGlobal("fetch", vi.fn());
    const res = await call(loginStart, "/api/auth/login/start", { phone: OWNER_PHONE, email: "x@example.com" });
    expect(res.status).toBe(400);
    expect(res.json.error.code).toBe("bad_request");
  });

  it("a Brevo failure at signup start gives 502 otp_send_failed and the row does not count", async () => {
    emailMode();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 500 })));
    const res = await call(signupStart, "/api/auth/signup/start", {
      phone: UNREGISTERED,
      email: "n@example.com",
      consent: true,
      noticeVersion: "1",
    });
    expect(res.status).toBe(502);
    expect(res.json.error.code).toBe("otp_send_failed");
    expect(await count("select count(*)::int as n from otp_challenges")).toBe(0);
    expect(ipLimit.record).not.toHaveBeenCalled();
    expect(logLines.join("")).toContain('"kind":"otp_email"');
  });

  it("a Brevo failure at login does not change the response; it is only logged", async () => {
    emailMode();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 500 })));
    const res = await call(loginStart, "/api/auth/login/start", { phone: OWNER_PHONE });
    expect(res.status).toBe(200);
    expect(res.text).toBe('{"ok":true}');
    await Promise.all(pending);
    expect(logLines.join("")).toContain('"kind":"otp_email"');
  });
});
