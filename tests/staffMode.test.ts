import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as logout } from "../src/app/api/auth/logout/route";
import { POST as signupComplete } from "../src/app/api/auth/signup/complete/route";
import { POST as signupStart } from "../src/app/api/auth/signup/start/route";
import { POST as signupVerify } from "../src/app/api/auth/signup/verify/route";
import { POST as consent } from "../src/app/api/consent/route";
import { GET as me } from "../src/app/api/me/route";
import { POST as emailStart } from "../src/app/api/owner/email/start/route";
import { POST as enterStaffMode } from "../src/app/api/session/staff-mode/route";
import { POST as exitStaffMode } from "../src/app/api/session/staff-mode/exit/route";
import { setAfterResponseForTests } from "../src/lib/server/http";
import { createTestDb, setClockForTests, type TestDb } from "./helpers/testDb";

// AC-14 API part: staff mode enter and exit with the owner PIN and its lock, owner routes and logout 403 in staff
// mode, consent for a picked staff member (AD-R2-25, OQ-33).

const T0 = new Date("2026-12-10T06:30:00Z");
let db: TestDb;
let clock = T0.getTime();
let seq = 0;

async function call(handler: (r: Request) => Promise<Response>, path: string, opts: { body?: unknown; cookie?: string; method?: string } = {}) {
  const headers: Record<string, string> = { "x-forwarded-for": `10.2.0.${++seq}` };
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
  return { status: res.status, text, json: text ? JSON.parse(text) : null, cookies: res.headers.getSetCookie() };
}

function cookieValue(cookies: string[], name: string): string {
  return cookies.find((x) => x.startsWith(`${name}=`))!.split(";")[0];
}

async function signupOwner(phone: string, pin: string): Promise<{ cookie: string; businessId: string }> {
  const s = await call(signupStart, "/api/auth/signup/start", { body: { phone, email: `${phone}@example.com`, consent: true, noticeVersion: "1" } });
  const v = await call(signupVerify, "/api/auth/signup/verify", { body: { phone, code: s.json.demoCode } });
  const c = await call(signupComplete, "/api/auth/signup/complete", {
    body: { businessName: "Staff Mode Shop", type: "retail", customTypeName: null, plan: "starter", pin },
    cookie: cookieValue(v.cookies, "abhyaas_signup"),
  });
  return { cookie: cookieValue(c.cookies, "abhyaas_session"), businessId: c.json.business.id };
}

beforeAll(async () => {
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  db = await createTestDb({ now: T0 });
  setAfterResponseForTests((task) => void task());
});
afterAll(async () => {
  setAfterResponseForTests(null);
  await db.close();
  vi.restoreAllMocks();
});
beforeEach(() => {
  clock = T0.getTime();
  setClockForTests(() => new Date(clock));
});

describe("AC-14 staff mode", () => {
  it("owner enters staff mode; owner routes and logout give 403; /api/me says staffMode", async () => {
    const { cookie } = await signupOwner("9877700001", "4321");
    const e = await call(enterStaffMode, "/api/session/staff-mode", { cookie });
    expect(e.status).toBe(200);
    expect(e.json).toEqual({ ok: true });
    expect((await call(me, "/api/me", { method: "GET", cookie })).json.context).toBe("staffMode");
    expect((await call(logout, "/api/auth/logout", { cookie })).status).toBe(403);
    expect((await call(emailStart, "/api/owner/email/start", { body: { email: "a@example.com" }, cookie })).status).toBe(403);
    expect((await call(enterStaffMode, "/api/session/staff-mode", { cookie })).status).toBe(403);
  });

  it("exit needs the right PIN; 5 wrong PINs lock it for 15 minutes, even for the right PIN", async () => {
    const { cookie } = await signupOwner("9877700002", "4321");
    await call(enterStaffMode, "/api/session/staff-mode", { cookie });
    for (let i = 0; i < 5; i++) {
      const w = await call(exitStaffMode, "/api/session/staff-mode/exit", { body: { pin: "0000" }, cookie });
      expect(w.status).toBe(400);
      expect(w.json.error.code).toBe("pin_wrong");
    }
    const locked = await call(exitStaffMode, "/api/session/staff-mode/exit", { body: { pin: "4321" }, cookie });
    expect(locked.status).toBe(429);
    expect(locked.json.error.code).toBe("pin_locked");
    clock += 15 * 60_000 - 1;
    expect((await call(exitStaffMode, "/api/session/staff-mode/exit", { body: { pin: "4321" }, cookie })).status).toBe(429);
    clock += 1;
    const ok = await call(exitStaffMode, "/api/session/staff-mode/exit", { body: { pin: "4321" }, cookie });
    expect(ok.status).toBe(200);
    expect((await call(me, "/api/me", { method: "GET", cookie })).json.context).toBe("owner");
    // Exit is refused outside staff mode.
    expect((await call(exitStaffMode, "/api/session/staff-mode/exit", { body: { pin: "4321" }, cookie })).status).toBe(403);
  });

  it("a right PIN resets the wrong count", async () => {
    const { cookie } = await signupOwner("9877700003", "1111");
    await call(enterStaffMode, "/api/session/staff-mode", { cookie });
    for (let i = 0; i < 4; i++) await call(exitStaffMode, "/api/session/staff-mode/exit", { body: { pin: "2222" }, cookie });
    expect((await call(exitStaffMode, "/api/session/staff-mode/exit", { body: { pin: "1111" }, cookie })).status).toBe(200);
    await call(enterStaffMode, "/api/session/staff-mode", { cookie });
    expect((await call(exitStaffMode, "/api/session/staff-mode/exit", { body: { pin: "2222" }, cookie })).json.error.code).toBe("pin_wrong");
    expect((await call(exitStaffMode, "/api/session/staff-mode/exit", { body: { pin: "1111" }, cookie })).status).toBe(200);
  });

  it("consent for a picked staff member: staffId required, must be active staff of the business, stored for them", async () => {
    const { cookie, businessId } = await signupOwner("9877700004", "4321");
    await db.sql.query(
      `insert into users (id, business_id, role, name, role_key, phone, email, created_at)
       values ('usr_picked', $1, 'staff', 'Ravi', 'cashier', '9877700005', null, $2)`,
      [businessId, T0],
    );
    // Not allowed for the owner outside staff mode, nor on the demo path.
    expect((await call(consent, "/api/consent", { body: { noticeVersion: "1", staffId: "usr_picked" }, cookie })).status).toBe(403);
    expect((await call(consent, "/api/consent?biz=hotel-kesar", { body: { noticeVersion: "1", staffId: "staff-ravi" } })).status).toBe(403);
    await call(enterStaffMode, "/api/session/staff-mode", { cookie });
    expect((await call(consent, "/api/consent", { body: { noticeVersion: "1" }, cookie })).status).toBe(400);
    expect((await call(consent, "/api/consent", { body: { noticeVersion: "2", staffId: "usr_picked" }, cookie })).status).toBe(400);
    expect((await call(consent, "/api/consent", { body: { noticeVersion: "1", staffId: "staff-ravi" }, cookie })).status).toBe(404);
    const ok = await call(consent, "/api/consent", { body: { noticeVersion: "1", staffId: "usr_picked" }, cookie });
    expect(ok.status).toBe(200);
    expect(ok.json).toEqual({ ok: true });
    const rows = await db.sql.query<{ notice_version: string; consented_at: Date }>(
      "select notice_version, consented_at from consents where user_id = 'usr_picked'",
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].consented_at.toISOString()).toBe(T0.toISOString());
  });
});
