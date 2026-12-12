import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as loginStart } from "../src/app/api/auth/login/start/route";
import { POST as loginResend } from "../src/app/api/auth/login/resend/route";
import { POST as loginVerify } from "../src/app/api/auth/login/verify/route";
import { POST as logout } from "../src/app/api/auth/logout/route";
import { POST as signupComplete } from "../src/app/api/auth/signup/complete/route";
import { POST as signupStart } from "../src/app/api/auth/signup/start/route";
import { POST as signupVerify } from "../src/app/api/auth/signup/verify/route";
import { POST as consent } from "../src/app/api/consent/route";
import { GET as me } from "../src/app/api/me/route";
import { GET as situations } from "../src/app/api/situations/route";
import { POST as emailStart } from "../src/app/api/owner/email/start/route";
import { POST as emailVerify } from "../src/app/api/owner/email/verify/route";
import { setAfterResponseForTests } from "../src/lib/server/http";
import { createTestDb, setClockForTests, type TestDb } from "./helpers/testDb";

// AC-5, AC-6 (IP part, real limiter), AC-8, AC-9, AC-10, AC-11 (signup part), AC-13 (API part), AC-66 (API part),
// AD-R2-21 to AD-R2-23, GET /api/me.

const T0 = new Date("2026-12-10T06:30:00Z");

let db: TestDb;
let pending: Promise<void>[] = [];
let clock = T0.getTime();
let ipSeq = 0;
let ip = "10.1.0.1";

type Res = { status: number; text: string; json: any; cookies: string[] };

async function call(
  handler: (r: Request) => Promise<Response>,
  path: string,
  opts: { body?: unknown; cookie?: string; method?: string; https?: boolean; ip?: string } = {},
): Promise<Res> {
  const headers: Record<string, string> = { "x-forwarded-for": opts.ip ?? ip };
  if (opts.body !== undefined) headers["content-type"] = "application/json";
  if (opts.cookie) headers.cookie = opts.cookie;
  const res = await handler(
    new Request(`${opts.https ? "https" : "http"}://localhost${path}`, {
      method: opts.method ?? "POST",
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    }),
  );
  const text = await res.text();
  return { status: res.status, text, json: text ? JSON.parse(text) : null, cookies: res.headers.getSetCookie() };
}

function cookieValue(cookies: string[], name: string): string {
  const c = cookies.find((x) => x.startsWith(`${name}=`));
  if (!c) throw new Error(`no ${name} cookie`);
  return c.split(";")[0];
}

async function count(sql: string, params: unknown[] = []): Promise<number> {
  return (await db.sql.query<{ n: number }>(sql, params))[0].n;
}

// Full owner signup in demo mode; returns the session cookie ("abhyaas_session=...").
async function signupOwner(phone: string, email: string, name = "Test Shop"): Promise<string> {
  const s = await call(signupStart, "/api/auth/signup/start", { body: { phone, email, consent: true, noticeVersion: "1" } });
  expect(s.status).toBe(200);
  const v = await call(signupVerify, "/api/auth/signup/verify", { body: { phone, code: s.json.demoCode } });
  expect(v.status).toBe(200);
  const c = await call(signupComplete, "/api/auth/signup/complete", {
    body: { businessName: name, type: "retail", customTypeName: null, plan: "lite", pin: "1234" },
    cookie: cookieValue(v.cookies, "abhyaas_signup"),
  });
  expect(c.status).toBe(200);
  return cookieValue(c.cookies, "abhyaas_session");
}

async function addStaff(businessId: string, id: string, phone: string, email: string | null) {
  await db.sql.query(
    `insert into users (id, business_id, role, name, role_key, phone, email, created_at)
     values ($1, $2, 'staff', 'Staffer', 'cashier', $3, $4, $5)`,
    [id, businessId, phone, email, T0],
  );
}

beforeAll(async () => {
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  db = await createTestDb({ now: T0 });
});
afterAll(async () => {
  setAfterResponseForTests(null);
  await db.close();
  vi.restoreAllMocks();
});
beforeEach(() => {
  clock = T0.getTime();
  setClockForTests(() => new Date(clock));
  pending = [];
  setAfterResponseForTests((task) => {
    pending.push(task());
  });
  ip = `10.1.0.${++ipSeq}`; // a fresh IP per test, so the per-IP limit does not carry over
  for (const k of ["OTP_MODE", "VERCEL", "BREVO_API_KEY", "OTP_EMAIL_FROM"]) vi.stubEnv(k, "");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("AC-4 / AC-11 signup (API)", () => {
  it("signup creates the business, owner, consent, starter copy and an owner session", async () => {
    const cookie = await signupOwner("9811100001", "Owner@Example.com", "  Gupta Store ");
    const m = await call(me, "/api/me", { method: "GET", cookie });
    expect(m.status).toBe(200);
    expect(m.json.context).toBe("owner");
    expect(m.json.business).toMatchObject({ name: "Gupta Store", type: "retail", plan: "lite", isDemo: false, ownerEmail: "owner@example.com" });
    expect(m.json.user).toMatchObject({ role: "owner" });
    expect(m.json.consentRequired).toBe(false);
    expect(m.json.usage).toMatchObject({ used: 0, included: 150, pool: "business" });
    const bizId = m.json.business.id as string;
    expect(await count("select count(*)::int as n from consents c join users u on u.id = c.user_id where u.business_id = $1", [bizId])).toBe(1);
    expect(await count("select count(*)::int as n from signup_tickets")).toBe(0);
    const pin = await db.sql.query<{ pin_hash: string }>("select pin_hash from users where business_id = $1", [bizId]);
    expect(pin[0].pin_hash).toMatch(/^scrypt\$/);
    expect(pin[0].pin_hash).not.toContain("1234");
  });

  it("signup verify for a phone in use: wrong code gives otp_wrong, the right code gives 409 and no ticket", async () => {
    await signupOwner("9811100002", "taken@example.com");
    const s = await call(signupStart, "/api/auth/signup/start", {
      body: { phone: "9811100002", email: "other@example.com", consent: true, noticeVersion: "1" },
    });
    expect(s.status).toBe(200); // no phone check at start (AD-R2-23)
    const wrong = s.json.demoCode === "000000" ? "111111" : "000000";
    const w = await call(signupVerify, "/api/auth/signup/verify", { body: { phone: "9811100002", code: wrong } });
    expect(w.status).toBe(400);
    expect(w.json.error.code).toBe("otp_wrong");
    const v = await call(signupVerify, "/api/auth/signup/verify", { body: { phone: "9811100002", code: s.json.demoCode } });
    expect(v.status).toBe(409);
    expect(v.json.error.code).toBe("phone_in_use");
    expect(v.cookies.some((c) => c.startsWith("abhyaas_signup="))).toBe(false);
    expect(await count("select count(*)::int as n from signup_tickets")).toBe(0);
  });

  it("complete re-checks the phone: taken between verify and complete gives 409 and creates nothing", async () => {
    const phone = "9811100003";
    const s = await call(signupStart, "/api/auth/signup/start", { body: { phone, email: "a3@example.com", consent: true, noticeVersion: "1" } });
    const v = await call(signupVerify, "/api/auth/signup/verify", { body: { phone, code: s.json.demoCode } });
    const before = await count("select count(*)::int as n from businesses");
    await addStaff("hotel-kesar", "usr_race", phone, null);
    const c = await call(signupComplete, "/api/auth/signup/complete", {
      body: { businessName: "Race", type: "retail", customTypeName: null, plan: "lite", pin: "1234" },
      cookie: cookieValue(v.cookies, "abhyaas_signup"),
    });
    expect(c.status).toBe(409);
    expect(c.json.error.code).toBe("phone_in_use");
    expect(await count("select count(*)::int as n from businesses")).toBe(before);
  });

  it("complete without a ticket is 401; consent must be true; Custom needs a type name", async () => {
    const body = { businessName: "X", type: "retail", customTypeName: null, plan: "lite", pin: "1234" };
    expect((await call(signupComplete, "/api/auth/signup/complete", { body })).status).toBe(401);
    const noConsent = await call(signupStart, "/api/auth/signup/start", {
      body: { phone: "9811100004", email: "a@example.com", consent: false, noticeVersion: "1" },
    });
    expect(noConsent.status).toBe(400);
    const badPhone = await call(signupStart, "/api/auth/signup/start", {
      body: { phone: "5811100004", email: "a@example.com", consent: true, noticeVersion: "1" },
    });
    expect(badPhone.status).toBe(400);
    const s = await call(signupStart, "/api/auth/signup/start", { body: { phone: "9811100004", email: "a@example.com", consent: true, noticeVersion: "1" } });
    const v = await call(signupVerify, "/api/auth/signup/verify", { body: { phone: "9811100004", code: s.json.demoCode } });
    const ticket = cookieValue(v.cookies, "abhyaas_signup");
    const custom = await call(signupComplete, "/api/auth/signup/complete", {
      body: { ...body, type: "custom", customTypeName: null },
      cookie: ticket,
    });
    expect(custom.status).toBe(400);
    const ok = await call(signupComplete, "/api/auth/signup/complete", {
      body: { ...body, type: "custom", customTypeName: "Mobile repair" },
      cookie: ticket,
    });
    expect(ok.status).toBe(200);
    expect(ok.json.business).toMatchObject({ type: "custom", customTypeName: "Mobile repair" });
  });

  it("the signup ticket expires after 30 minutes", async () => {
    const phone = "9811100005";
    const s = await call(signupStart, "/api/auth/signup/start", { body: { phone, email: "a5@example.com", consent: true, noticeVersion: "1" } });
    const v = await call(signupVerify, "/api/auth/signup/verify", { body: { phone, code: s.json.demoCode } });
    clock += 30 * 60_000;
    const c = await call(signupComplete, "/api/auth/signup/complete", {
      body: { businessName: "Late", type: "retail", customTypeName: null, plan: "lite", pin: "1234" },
      cookie: cookieValue(v.cookies, "abhyaas_signup"),
    });
    expect(c.status).toBe(401);
  });
});

describe("AC-5 / AC-66 demo OTP mode login", () => {
  it("a registered number with email gets the on-screen code and logs in with it", async () => {
    await signupOwner("9822200001", "o5@example.com");
    const s = await call(loginStart, "/api/auth/login/start", { body: { phone: "9822200001" } });
    expect(s.status).toBe(200);
    expect(s.json).toEqual({ ok: true, demoCode: expect.stringMatching(/^[0-9]{6}$/) });
    const v = await call(loginVerify, "/api/auth/login/verify", { body: { phone: "9822200001", code: s.json.demoCode } });
    expect(v.status).toBe(200);
    expect(v.json).toEqual({ role: "owner", consentRequired: false });
    const m = await call(me, "/api/me", { method: "GET", cookie: cookieValue(v.cookies, "abhyaas_session") });
    expect(m.json.context).toBe("owner");
  });

  it("unregistered and staff-without-email numbers get the same 409 demo_cannot_login and no row", async () => {
    await addStaff("hotel-kesar", "usr_noemail66", "9822200002", null);
    const before = await count("select count(*)::int as n from otp_challenges");
    const a = await call(loginStart, "/api/auth/login/start", { body: { phone: "9822200099" } });
    const b = await call(loginStart, "/api/auth/login/start", { body: { phone: "9822200002" } });
    const c = await call(loginResend, "/api/auth/login/resend", { body: { phone: "9822200002" } });
    expect(a.status).toBe(409);
    expect(a.json.error.code).toBe("demo_cannot_login");
    expect(b.text).toBe(a.text);
    expect(c.text).toBe(a.text);
    expect(await count("select count(*)::int as n from otp_challenges")).toBe(before);
  });
});

describe("AC-13 email mode: one generic answer for every number", () => {
  it("unregistered, staff without email and registered with email get byte-identical answers; only the last gets a code", async () => {
    await signupOwner("9833300001", "o13@example.com");
    const ownerCookie = await signupOwner("9833300003", "o13b@example.com", "Other");
    const bizId = (await call(me, "/api/me", { method: "GET", cookie: ownerCookie })).json.business.id;
    await addStaff(bizId, "usr_noemail13", "9833300002", null);
    vi.stubEnv("OTP_MODE", "email");
    vi.stubEnv("BREVO_API_KEY", "fake-key");
    vi.stubEnv("OTP_EMAIL_FROM", "sender@example.com");
    const fetchFake = vi.fn(async (_u: string | URL | Request, _i?: RequestInit) => new Response("{}", { status: 201 }));
    vi.stubGlobal("fetch", fetchFake);
    await db.sql.query("delete from otp_challenges");

    const a = await call(loginStart, "/api/auth/login/start", { body: { phone: "9833300099" } });
    const b = await call(loginStart, "/api/auth/login/start", { body: { phone: "9833300002" } });
    const c = await call(loginStart, "/api/auth/login/start", { body: { phone: "9833300001" } });
    await Promise.all(pending);
    for (const r of [a, b, c]) {
      expect(r.status).toBe(200);
      expect(r.text).toBe('{"ok":true}');
    }
    expect(fetchFake).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(fetchFake.mock.calls[0][1]?.body)).to).toEqual([{ email: "o13@example.com" }]);
    const rows = await db.sql.query<{ phone: string; code_hash: string | null; target_email: string | null }>(
      "select phone, code_hash, target_email from otp_challenges order by id",
    );
    expect(rows.map((r) => [r.phone, r.code_hash !== null, r.target_email])).toEqual([
      ["9833300099", false, null],
      ["9833300002", false, null],
      ["9833300001", true, "o13@example.com"],
    ]);
    // Verify answers alike too: any code on a silent row is otp_wrong.
    const va = await call(loginVerify, "/api/auth/login/verify", { body: { phone: "9833300099", code: "123456" } });
    const sent = /code is ([0-9]{6})\./.exec(JSON.parse(String(fetchFake.mock.calls[0][1]?.body)).textContent)![1];
    const vb = await call(loginVerify, "/api/auth/login/verify", { body: { phone: "9833300001", code: sent === "123456" ? "654321" : "123456" } });
    expect(va.status).toBe(400);
    expect(va.json.error.code).toBe("otp_wrong");
    expect(vb.text).toBe(va.text);
  });

  it("a staff member with email logs in, gets consentRequired, and is gated until POST /api/consent", async () => {
    const ownerCookie = await signupOwner("9833300011", "o13c@example.com", "Gate");
    const bizId = (await call(me, "/api/me", { method: "GET", cookie: ownerCookie })).json.business.id;
    await addStaff(bizId, "usr_withemail13", "9833300012", "staff13@example.com");
    const s = await call(loginStart, "/api/auth/login/start", { body: { phone: "9833300012" } });
    const v = await call(loginVerify, "/api/auth/login/verify", { body: { phone: "9833300012", code: s.json.demoCode } });
    expect(v.json).toEqual({ role: "staff", consentRequired: true });
    const cookie = cookieValue(v.cookies, "abhyaas_session");
    const m = await call(me, "/api/me", { method: "GET", cookie });
    expect(m.status).toBe(200);
    expect(m.json).toMatchObject({ context: "staff", consentRequired: true });
    expect(m.json.business.ownerEmail).toBeUndefined();
    const gated = await call(situations, "/api/situations", { method: "GET", cookie });
    expect(gated.status).toBe(403);
    expect(gated.json.error.code).toBe("consent_required");
    expect((await call(consent, "/api/consent", { body: { noticeVersion: "1", staffId: "usr_other" }, cookie })).status).toBe(403);
    const ok = await call(consent, "/api/consent", { body: { noticeVersion: "1" }, cookie });
    expect(ok.status).toBe(200);
    expect(ok.json).toEqual({ ok: true });
    expect((await call(me, "/api/me", { method: "GET", cookie })).json.consentRequired).toBe(false);
    expect((await call(situations, "/api/situations", { method: "GET", cookie })).status).toBe(200);
    const rows = await db.sql.query<{ notice_version: string; consented_at: Date }>(
      "select notice_version, consented_at from consents where user_id = 'usr_withemail13'",
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].notice_version).toBe("1");
  });
});

describe("AC-8 sign-in off", () => {
  it("email mode without the Brevo key or sender, and Vercel with demo mode, give 503 signin_off on auth routes", async () => {
    const routes: [typeof loginStart, string, unknown][] = [
      [loginStart, "/api/auth/login/start", { phone: "9844400001" }],
      [loginVerify, "/api/auth/login/verify", { phone: "9844400001", code: "123456" }],
      [signupStart, "/api/auth/signup/start", { phone: "9844400001", email: "a@example.com", consent: true, noticeVersion: "1" }],
      [signupVerify, "/api/auth/signup/verify", { phone: "9844400001", code: "123456" }],
      [signupComplete, "/api/auth/signup/complete", { businessName: "X", type: "retail", customTypeName: null, plan: "lite", pin: "1234" }],
    ];
    for (const env of [{ OTP_MODE: "email", BREVO_API_KEY: "", OTP_EMAIL_FROM: "s@example.com" }, { OTP_MODE: "email", BREVO_API_KEY: "k", OTP_EMAIL_FROM: "" }, { OTP_MODE: "demo", VERCEL: "1" }]) {
      for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
      for (const [h, path, body] of routes) {
        const r = await call(h, path, { body });
        expect(r.status, path).toBe(503);
        expect(r.json.error.code).toBe("signin_off");
      }
      vi.unstubAllEnvs();
    }
    // Demo businesses still work.
    vi.stubEnv("VERCEL", "1");
    expect((await call(me, "/api/me?biz=hotel-kesar", { method: "GET" })).status).toBe(200);
  });
});

describe("AC-9 session cookie and logout", () => {
  it("has HttpOnly, SameSite=Lax, Path=/, Max-Age=2592000, Secure on https only", async () => {
    await signupOwner("9855500001", "o9@example.com");
    for (const https of [false, true]) {
      const s = await call(loginStart, "/api/auth/login/start", { body: { phone: "9855500001" }, https });
      const v = await call(loginVerify, "/api/auth/login/verify", { body: { phone: "9855500001", code: s.json.demoCode }, https });
      const c = v.cookies.find((x) => x.startsWith("abhyaas_session="))!;
      const parts = c.split(";").map((p) => p.trim());
      expect(parts[0]).toMatch(/^abhyaas_session=[A-Za-z0-9_-]{43}$/);
      expect(parts).toEqual(expect.arrayContaining(["HttpOnly", "SameSite=Lax", "Path=/", "Max-Age=2592000"]));
      expect(parts.includes("Secure")).toBe(https);
    }
  });

  it("x-forwarded-proto https also sets Secure", async () => {
    await signupOwner("9855500003", "o9c@example.com");
    const s = await call(loginStart, "/api/auth/login/start", { body: { phone: "9855500003" } });
    const res = await loginVerify(
      new Request("http://localhost/api/auth/login/verify", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-proto": "https", "x-forwarded-for": ip },
        body: JSON.stringify({ phone: "9855500003", code: s.json.demoCode }),
      }),
    );
    expect(res.headers.getSetCookie().find((x) => x.startsWith("abhyaas_session="))).toContain("Secure");
  });

  it("after logout the old cookie gets 401, and the session row is gone", async () => {
    const cookie = await signupOwner("9855500002", "o9b@example.com");
    expect((await call(me, "/api/me", { method: "GET", cookie })).status).toBe(200);
    const out = await call(logout, "/api/auth/logout", { cookie });
    expect(out.status).toBe(200);
    expect(out.json).toEqual({ ok: true });
    expect(out.cookies.find((x) => x.startsWith("abhyaas_session="))).toContain("Max-Age=0");
    const after = await call(me, "/api/me", { method: "GET", cookie });
    expect(after.status).toBe(401);
    expect(after.json.error.code).toBe("unauthorized");
    expect((await call(logout, "/api/auth/logout", {})).status).toBe(401);
  });

  it("a session expires after 30 days", async () => {
    const cookie = await signupOwner("9855500004", "o9d@example.com");
    clock += 30 * 24 * 3600_000;
    expect((await call(me, "/api/me", { method: "GET", cookie })).status).toBe(401);
  });
});

describe("AC-10 owner email change", () => {
  it("saves the new email only after the right code sent to the new address", async () => {
    const cookie = await signupOwner("9866600001", "old@example.com");
    const s = await call(emailStart, "/api/owner/email/start", { body: { email: "New@Example.com" }, cookie });
    expect(s.status).toBe(200);
    const code = s.json.demoCode as string;
    const wrong = code === "000000" ? "111111" : "000000";
    const w = await call(emailVerify, "/api/owner/email/verify", { body: { code: wrong }, cookie });
    expect(w.json.error.code).toBe("otp_wrong");
    expect((await call(me, "/api/me", { method: "GET", cookie })).json.business.ownerEmail).toBe("old@example.com");
    const ok = await call(emailVerify, "/api/owner/email/verify", { body: { code }, cookie });
    expect(ok.status).toBe(200);
    expect(ok.json).toEqual({ ok: true, email: "new@example.com" });
    expect((await call(me, "/api/me", { method: "GET", cookie })).json.business.ownerEmail).toBe("new@example.com");
    // The code goes to the new address (email mode).
    vi.stubEnv("OTP_MODE", "email");
    vi.stubEnv("BREVO_API_KEY", "fake-key");
    vi.stubEnv("OTP_EMAIL_FROM", "sender@example.com");
    const fetchFake = vi.fn(async (_u: string | URL | Request, _i?: RequestInit) => new Response("{}", { status: 201 }));
    vi.stubGlobal("fetch", fetchFake);
    const e = await call(emailStart, "/api/owner/email/start", { body: { email: "third@example.com" }, cookie });
    expect(e.text).toBe('{"ok":true}');
    expect(JSON.parse(String(fetchFake.mock.calls[0][1]?.body)).to).toEqual([{ email: "third@example.com" }]);
  });

  it("is refused in the demo context", async () => {
    expect((await call(emailStart, "/api/owner/email/start?biz=hotel-kesar", { body: { email: "x@example.com" } })).status).toBe(403);
  });
});

describe("GET /api/me", () => {
  it("demo context: business of the demo, no user, demo usage pool", async () => {
    const m = await call(me, "/api/me?biz=hotel-kesar", { method: "GET" });
    expect(m.status).toBe(200);
    expect(m.json).toMatchObject({ context: "demo", user: null, consentRequired: false });
    expect(m.json.business).toMatchObject({ id: "hotel-kesar", type: "hotel", isDemo: true, plan: null });
    expect(m.json.business.ownerEmail).toBeUndefined();
    expect(m.json.usage.pool).toBe("demo");
  });

  it("401 with no session, 404 for an unknown biz", async () => {
    expect((await call(me, "/api/me", { method: "GET" })).status).toBe(401);
    expect((await call(me, "/api/me?biz=nope", { method: "GET" })).status).toBe(404);
  });
});

describe("AC-6 per-IP limit (real limiter; passes once WP-E's rateLimit.ts body is merged)", () => {
  it("the 61st code issue from one IP within 3600 s gets 429 otp_send_limit (OQ-54)", async () => {
    const fixedIp = "10.9.9.9";
    for (let i = 0; i < 60; i++) {
      const r = await call(signupStart, "/api/auth/signup/start", {
        body: { phone: `97000000${String(i).padStart(2, "0")}`, email: `ip${i}@example.com`, consent: true, noticeVersion: "1" },
        ip: fixedIp,
      });
      expect(r.status).toBe(200);
    }
    const eleventh = await call(signupStart, "/api/auth/signup/start", {
      body: { phone: "9700000060", email: "ip60@example.com", consent: true, noticeVersion: "1" },
      ip: fixedIp,
    });
    expect(eleventh.status).toBe(429);
    expect(eleventh.json.error.code).toBe("otp_send_limit");
    clock += 3600_000 + 1;
    const later = await call(signupStart, "/api/auth/signup/start", {
      body: { phone: "9700000060", email: "ip60@example.com", consent: true, noticeVersion: "1" },
      ip: fixedIp,
    });
    expect(later.status).toBe(200);
  });
});
