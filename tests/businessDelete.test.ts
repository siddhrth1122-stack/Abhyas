import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { POST as deleteRoute } from "../src/app/api/business/delete/route";
import { setClockForTests } from "../src/lib/server/clock";
import { createBusinessWithOwner } from "../src/lib/server/db/businesses";
import { createTestDb, type TestDb } from "./helpers/testDb";
import { createOwnerBusiness, createSession, type OwnerBiz } from "./helpers/ownerSession";

// AC-22: business deletion (spec 5.11, architecture R2-7.7).

const AT = new Date("2026-12-10T06:30:00Z");
const BASE = "http://localhost:3000";

let db: TestDb;
let a: OwnerBiz;
let b: OwnerBiz;
let staffId: string;
let removedId: string;
let staffCookie: string;

beforeAll(async () => {
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  db = await createTestDb({ now: AT });
  setClockForTests(AT);
  a = await createOwnerBusiness(db.sql, { name: "Hotel  Aman", phone: "9000000001", at: AT });
  b = await createOwnerBusiness(db.sql, { name: "Shop B", phone: "9000000002", type: "retail", at: AT });

  // Business A: one active staff (consent, session, push, attempt, ledger), one removed staff, audit rows,
  // OTP rows and phone state for its phones, rate-limit hits of its bucket.
  staffId = "usr_aaaaaaaaaaaaaaa1";
  removedId = "usr_aaaaaaaaaaaaaaa2";
  await db.sql.query(
    `insert into users (id, business_id, role, name, role_key, phone, email, created_at) values
       ($1, $3, 'staff', 'Meera', 'front_desk', '9111111111', 'm@example.com', $4),
       ($2, $3, 'staff', 'Old', 'front_desk', '9111111112', null, $4)`,
    [staffId, removedId, a.business.id, AT],
  );
  await db.sql.query("update users set removed_at = $2 where id = $1", [removedId, AT]);
  await db.sql.query("insert into consents (user_id, notice_version, consented_at) values ($1, '1', $2)", [staffId, AT]);
  staffCookie = await createSession(db.sql, staffId, a.business.id, AT, false);
  await db.sql.query(
    `insert into push_subscriptions (business_id, user_id, endpoint, p256dh, auth, lang, created_at)
     values ($1, $2, 'https://push.example/a', 'k', 'a', 'en', $3)`,
    [a.business.id, staffId, AT],
  );
  const p = (await db.sql.query<{ situation_id: string; id: string }>(
    "select situation_id, id from personas where business_id = $1 limit 1",
    [a.business.id],
  ))[0];
  await db.sql.query(
    `insert into attempts (id, business_id, staff_id, situation_id, persona_id, lang, customer_lang, mode, started_at, ended_at,
       duration_sec, end_reason, push_to_talk_used, turns, result, score, passed, feedback, scoring_source, metered, minutes, created_at)
     values ('att_00000000000000a1', $1, $2, $3, $4, 'en', null, 'keyed', $5, $5, 90, 'completed', false, '[]', '{}', 70, true,
       '{}', 'llm', true, 2, $5)`,
    [a.business.id, staffId, p.situation_id, p.id, AT],
  );
  await db.sql.query(
    "insert into usage_ledger (pool, business_id, attempt_id, month, minutes, created_at) values ($1, $1, 'att_00000000000000a1', '2026-12', 2, $2)",
    [a.business.id, AT],
  );
  await db.sql.query(
    "insert into audit_log (business_id, actor_user_id, action, staff_id, created_at) values ($1, $2, 'staff_add', $3, $4), ($1, $2, 'staff_remove', $5, $4)",
    [a.business.id, a.owner.id, staffId, AT, removedId],
  );
  const exp = new Date(AT.getTime() + 300_000);
  for (const phone of ["9000000001", "9111111111", "9111111112", "9000000002"]) {
    await db.sql.query(
      "insert into otp_challenges (phone, purpose, target_email, code_hash, created_at, expires_at) values ($1, 'login', 'x@example.com', 'h', $2, $3)",
      [phone, AT, exp],
    );
    await db.sql.query("insert into otp_phone_state (phone, failed_count) values ($1, 1)", [phone]);
  }
  await db.sql.query(
    "insert into signup_tickets (token_hash, phone, email, notice_version, consented_at, created_at, expires_at) values ('t1', '9000000001', 'x@example.com', '1', $1, $1, $2), ('t2', '9000000002', 'y@example.com', '1', $1, $1, $2)",
    [AT, exp],
  );
  await db.sql.query("insert into rate_limit_hits (bucket, at) values ($1, $3), ($2, $3), ('ip:1.2.3.4:ai', $3)", [
    `biz:${a.business.id}:paid`,
    `biz:${b.business.id}:paid`,
    AT,
  ]);
});
afterAll(async () => {
  await db.close();
  vi.restoreAllMocks();
});

function req(path: string, opts: { cookie?: string; body?: unknown } = {}): Request {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (opts.cookie) headers.cookie = opts.cookie;
  return new Request(`${BASE}${path}`, { method: "POST", headers, body: JSON.stringify(opts.body ?? {}) });
}

async function count(text: string, p: unknown[] = []): Promise<number> {
  return (await db.sql.query<{ n: number }>(text, p))[0].n;
}

async function rowsOf(businessId: string, phones: string[], userIds: string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const t of ["businesses"]) out[t] = await count(`select count(*)::int as n from ${t} where id = $1`, [businessId]);
  for (const t of ["users", "sessions", "situations", "personas", "attempts", "usage_ledger", "audit_log", "push_subscriptions"]) {
    out[t] = await count(`select count(*)::int as n from ${t} where business_id = $1`, [businessId]);
  }
  out.consents = await count("select count(*)::int as n from consents where user_id = any($1::text[])", [userIds]);
  for (const t of ["otp_challenges", "otp_phone_state", "signup_tickets"]) {
    out[t] = await count(`select count(*)::int as n from ${t} where phone = any($1::text[])`, [phones]);
  }
  out.rate_limit_hits = await count("select count(*)::int as n from rate_limit_hits where bucket = $1", [`biz:${businessId}:paid`]);
  return out;
}

describe("AC-22 business deletion", () => {
  it("demo context gets 403 and nothing is deleted", async () => {
    const res = await deleteRoute(req("/api/business/delete?biz=hotel-kesar", { body: { confirmName: "Hotel Kesar" } }));
    expect(res.status).toBe(403);
    expect(await count("select count(*)::int as n from businesses where id = 'hotel-kesar'")).toBe(1);
  });

  it("staff mode and staff contexts get 403", async () => {
    const sm = await createSession(db.sql, a.owner.id, a.business.id, AT, true);
    for (const cookie of [sm, staffCookie]) {
      const res = await deleteRoute(req("/api/business/delete", { cookie, body: { confirmName: "Hotel  Aman" } }));
      expect(res.status).toBe(403);
    }
    await db.sql.query("delete from sessions where user_id = $1 and staff_mode", [a.owner.id]);
    expect(await count("select count(*)::int as n from businesses where id = $1", [a.business.id])).toBe(1);
  });

  it("no session gives 401", async () => {
    const res = await deleteRoute(req("/api/business/delete", { body: { confirmName: "Hotel  Aman" } }));
    expect(res.status).toBe(401);
  });

  it("a name that is not exactly equal (case, spaces) gives 400 and deletes nothing", async () => {
    for (const confirmName of ["hotel  aman", "Hotel Aman", " Hotel  Aman", "Hotel  Aman ", ""]) {
      const res = await deleteRoute(req("/api/business/delete", { cookie: a.ownerCookie, body: { confirmName } }));
      expect(res.status).toBe(400);
      expect((await res.json()).error.code).toBe("bad_request");
    }
    const res = await deleteRoute(req("/api/business/delete", { cookie: a.ownerCookie, body: {} }));
    expect(res.status).toBe(400);
    expect(await count("select count(*)::int as n from businesses where id = $1", [a.business.id])).toBe(1);
  });

  it("the exact name deletes every row of the business, ends sessions, clears the cookie; other businesses are kept", async () => {
    const phones = ["9000000001", "9111111111", "9111111112"];
    const userIds = [a.owner.id, staffId, removedId];
    const before = await rowsOf(a.business.id, phones, userIds);
    for (const t of Object.keys(before)) expect(before[t], t).toBeGreaterThan(0);
    const otherBefore = await rowsOf(b.business.id, ["9000000002"], [b.owner.id]);

    const res = await deleteRoute(req("/api/business/delete", { cookie: a.ownerCookie, body: { confirmName: "Hotel  Aman" } }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toMatch(/^abhyaas_session=;/);
    expect(setCookie).toMatch(/Max-Age=0/);
    expect(setCookie).toMatch(/Path=\//);

    const after = await rowsOf(a.business.id, phones, userIds);
    for (const t of Object.keys(after)) expect(after[t], t).toBe(0);
    expect(await rowsOf(b.business.id, ["9000000002"], [b.owner.id])).toEqual(otherBefore);
    expect(await count("select count(*)::int as n from rate_limit_hits where bucket = 'ip:1.2.3.4:ai'")).toBe(1);
    expect(await count("select count(*)::int as n from businesses where id = 'hotel-kesar'")).toBe(1);

    // The session is invalid: the same cookie now gets 401.
    const again = await deleteRoute(req("/api/business/delete", { cookie: a.ownerCookie, body: { confirmName: "Hotel  Aman" } }));
    expect(again.status).toBe(401);

    // The phone can sign up again at once.
    const re = await db.sql.tx((tx) =>
      createBusinessWithOwner(
        tx,
        { name: "Hotel Aman 2", type: "hotel", customTypeName: null, plan: "lite", phone: "9000000001", email: "o@example.com", pinHash: "h", noticeVersion: "1", consentedAt: AT },
        AT,
      ),
    );
    expect("business" in re).toBe(true);
  });

  it("the cookie is Secure on https", async () => {
    const c = await createOwnerBusiness(db.sql, { name: "Secure Biz", phone: "9000000003", at: AT });
    const r = new Request("https://abhyaas.example/api/business/delete", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: c.ownerCookie },
      body: JSON.stringify({ confirmName: "Secure Biz" }),
    });
    const res = await deleteRoute(r);
    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toMatch(/; Secure/);
  });
});
