import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as listRoute, POST as addRoute } from "../src/app/api/staff/route";
import { DELETE as removeRoute } from "../src/app/api/staff/[id]/route";
import { setClockForTests } from "../src/lib/server/clock";
import { createTestDb, type TestDb } from "./helpers/testDb";
import { createOwnerBusiness, createSession, type OwnerBiz } from "./helpers/ownerSession";

// AC-11 (staff part), AC-12, GET /api/staff shapes per context (R2-8.2, AD-R2-25), demo and role restrictions (AC-22,
// R2-7.6).

const AT = new Date("2026-12-10T06:30:00Z");
const BASE = "http://localhost:3000";

let db: TestDb;
let a: OwnerBiz;
let b: OwnerBiz;

beforeAll(async () => {
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  db = await createTestDb({ now: AT });
  setClockForTests(AT);
  a = await createOwnerBusiness(db.sql, { name: "Hotel A", phone: "9000000001", at: AT });
  b = await createOwnerBusiness(db.sql, { name: "Shop B", phone: "9000000002", type: "retail", at: AT });
});
afterAll(async () => {
  await db.close();
  vi.restoreAllMocks();
});

function req(method: string, path: string, opts: { cookie?: string; body?: unknown } = {}): Request {
  const headers: Record<string, string> = {};
  if (opts.cookie) headers.cookie = opts.cookie;
  if (opts.body !== undefined) headers["content-type"] = "application/json";
  return new Request(`${BASE}${path}`, {
    method,
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
}

const params = (id: string) => ({ params: Promise.resolve({ id }) });

async function count(text: string, p: unknown[] = []): Promise<number> {
  return (await db.sql.query<{ n: number }>(text, p))[0].n;
}

async function add(owner: OwnerBiz, body: unknown) {
  const res = await addRoute(req("POST", "/api/staff", { cookie: owner.ownerCookie, body }));
  return { status: res.status, json: await res.json() };
}

describe("AC-12 owner adds staff", () => {
  it("adds a staff member with name, phone, optional email and a role of the type, and writes one audit row", async () => {
    const r = await add(a, { name: "  Meera ", phone: "9111111111", email: "Meera@Example.com", roleKey: "front_desk" });
    expect(r.status).toBe(200);
    expect(r.json.staff).toMatchObject({ name: "Meera", roleKey: "front_desk", phone: "9111111111", hasEmail: true, consented: false });
    expect(r.json.staff.id).toMatch(/^usr_[0-9a-f]{16}$/);
    const rows = await db.sql.query<{ email: string; role: string; business_id: string }>("select * from users where id = $1", [r.json.staff.id]);
    expect(rows[0]).toMatchObject({ email: "meera@example.com", role: "staff", business_id: a.business.id });
    const audit = await db.sql.query<Record<string, unknown>>("select * from audit_log where staff_id = $1", [r.json.staff.id]);
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ business_id: a.business.id, actor_user_id: a.owner.id, action: "staff_add" });
    expect(new Date(audit[0].created_at as string).toISOString()).toBe(AT.toISOString());
  });

  it("adds a staff member without email (null)", async () => {
    const r = await add(a, { name: "Sonu", phone: "9111111112", email: null, roleKey: "front_desk" });
    expect(r.status).toBe(200);
    expect(r.json.staff).toMatchObject({ name: "Sonu", hasEmail: false });
  });

  it("refuses a role that is not of the business type, bad phone, bad email, empty name, extra or missing fields with 400", async () => {
    const auditBefore = await count("select count(*)::int as n from audit_log");
    const usersBefore = await count("select count(*)::int as n from users");
    for (const body of [
      { name: "X", phone: "9111111113", email: null, roleKey: "cashier" }, // retail role in a hotel
      { name: "X", phone: "5111111113", email: null, roleKey: "front_desk" },
      { name: "X", phone: "9111111113", email: "not-an-email", roleKey: "front_desk" },
      { name: "   ", phone: "9111111113", email: null, roleKey: "front_desk" },
      { name: "x".repeat(61), phone: "9111111113", email: null, roleKey: "front_desk" },
      { name: "X", phone: "9111111113", roleKey: "front_desk" },
    ]) {
      const r = await add(a, body);
      expect(r.status).toBe(400);
      expect(r.json.error.code).toBe("bad_request");
    }
    expect(await count("select count(*)::int as n from audit_log")).toBe(auditBefore);
    expect(await count("select count(*)::int as n from users")).toBe(usersBefore);
  });
});

describe("AC-11 staff part: a phone already used by any user gives 409 and creates nothing", () => {
  it("refuses an owner's phone (other business), an active staff phone (same or other business)", async () => {
    await add(b, { name: "Imran", phone: "9222222222", email: null, roleKey: "cashier" });
    const auditBefore = await count("select count(*)::int as n from audit_log");
    const usersBefore = await count("select count(*)::int as n from users");
    for (const phone of ["9000000002", "9000000001", "9222222222", "9111111111"]) {
      const r = await add(a, { name: "Dup", phone, email: null, roleKey: "front_desk" });
      expect(r.status).toBe(409);
      expect(r.json.error.code).toBe("phone_in_use");
    }
    expect(await count("select count(*)::int as n from audit_log")).toBe(auditBefore);
    expect(await count("select count(*)::int as n from users")).toBe(usersBefore);
  });
});

describe("AC-12 owner removes staff", () => {
  it("after removal the staff member's next request gets 401, attempts are kept, one audit row per remove", async () => {
    const added = await add(a, { name: "Gone", phone: "9333333333", email: "gone@example.com", roleKey: "front_desk" });
    const staffId: string = added.json.staff.id;
    await db.sql.query("insert into consents (user_id, notice_version, consented_at) values ($1, '1', $2)", [staffId, AT]);
    const staffCookie = await createSession(db.sql, staffId, a.business.id, AT, false);
    await db.sql.query(
      `insert into push_subscriptions (business_id, user_id, endpoint, p256dh, auth, lang, created_at)
       values ($1, $2, 'https://push.example/1', 'k', 'a', 'en', $3)`,
      [a.business.id, staffId, AT],
    );
    const persona = (await db.sql.query<{ situation_id: string; id: string }>(
      "select situation_id, id from personas where business_id = $1 limit 1",
      [a.business.id],
    ))[0];
    await db.sql.query(
      `insert into attempts (id, business_id, staff_id, situation_id, persona_id, lang, customer_lang, mode, started_at, ended_at,
         duration_sec, end_reason, push_to_talk_used, turns, result, score, passed, feedback, scoring_source, metered, minutes, created_at)
       values ('att_0000000000000001', $1, $2, $3, $4, 'en', null, 'demo', $5, $5, 60, 'completed', false, '[]', '{}', 70, true,
         '{}', 'keyword', false, 0, $5)`,
      [a.business.id, staffId, persona.situation_id, persona.id, AT],
    );

    // The staff session works before removal (the staff context may read situations etc.; GET /api/staff is "no" for staff).
    const before = await listRoute(req("GET", "/api/staff", { cookie: staffCookie }));
    expect(before.status).toBe(403);

    const res = await removeRoute(req("DELETE", `/api/staff/${staffId}`, { cookie: a.ownerCookie }), params(staffId));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });

    const after = await listRoute(req("GET", "/api/staff", { cookie: staffCookie }));
    expect(after.status).toBe(401);
    expect(await count("select count(*)::int as n from sessions where user_id = $1", [staffId])).toBe(0);
    expect(await count("select count(*)::int as n from push_subscriptions where user_id = $1", [staffId])).toBe(0);
    expect(await count("select count(*)::int as n from attempts where staff_id = $1", [staffId])).toBe(1);
    expect(await count("select count(*)::int as n from users where id = $1 and removed_at is not null", [staffId])).toBe(1);
    const audit = await db.sql.query<Record<string, unknown>>("select * from audit_log where staff_id = $1 order by id", [staffId]);
    expect(audit.map((r) => r.action)).toEqual(["staff_add", "staff_remove"]);
    expect(audit[1]).toMatchObject({ business_id: a.business.id, actor_user_id: a.owner.id });

    // Not in the list any more; the phone can be added again (new user id).
    const list = await (await listRoute(req("GET", "/api/staff", { cookie: a.ownerCookie }))).json();
    expect(list.staff.map((s: { id: string }) => s.id)).not.toContain(staffId);
    const again = await add(a, { name: "Gone", phone: "9333333333", email: null, roleKey: "front_desk" });
    expect(again.status).toBe(200);
    expect(again.json.staff.id).not.toBe(staffId);

    // Removing again is 404 (no longer an active staff member); no second remove audit row.
    const twice = await removeRoute(req("DELETE", `/api/staff/${staffId}`, { cookie: a.ownerCookie }), params(staffId));
    expect(twice.status).toBe(404);
    expect(await count("select count(*)::int as n from audit_log where staff_id = $1 and action = 'staff_remove'", [staffId])).toBe(1);
  });

  it("an id of another business, the owner's own id or an unknown id gives 404 and changes nothing", async () => {
    // A later time than Imran's add, so the created_at list order is fixed (equal times fall back to random ids).
    setClockForTests(new Date(AT.getTime() + 60_000));
    const other = await add(b, { name: "Kavita", phone: "9444444444", email: null, roleKey: "floor_stock" });
    setClockForTests(AT);
    const auditBefore = await count("select count(*)::int as n from audit_log");
    for (const id of [other.json.staff.id, a.owner.id, "usr_ffffffffffffffff", "staff-ravi"]) {
      const res = await removeRoute(req("DELETE", `/api/staff/${id}`, { cookie: a.ownerCookie }), params(id));
      expect(res.status).toBe(404);
    }
    expect(await count("select count(*)::int as n from audit_log")).toBe(auditBefore);
    expect(await count("select count(*)::int as n from users where id = $1 and removed_at is null", [other.json.staff.id])).toBe(1);
  });
});

describe("GET /api/staff per context (R2-8.2, AD-R2-25)", () => {
  it("owner context: active staff in created_at order with phone, hasEmail and consented; only this business", async () => {
    const res = await listRoute(req("GET", "/api/staff", { cookie: b.ownerCookie }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.staff.map((s: { name: string }) => s.name)).toEqual(["Imran", "Kavita"]);
    expect(Object.keys(json.staff[0]).sort()).toEqual(["consented", "hasEmail", "id", "name", "phone", "roleKey"]);
    expect(json.staff[0]).toMatchObject({ name: "Imran", roleKey: "cashier", phone: "9222222222", hasEmail: false, consented: false });
  });

  it("staff-mode context: id, name, roleKey and consented only", async () => {
    const smCookie = await createSession(db.sql, b.owner.id, b.business.id, AT, true);
    const imranId = (await db.sql.query<{ id: string }>("select id from users where phone = '9222222222'"))[0].id;
    await db.sql.query("insert into consents (user_id, notice_version, consented_at) values ($1, '1', $2)", [imranId, AT]);
    const json = await (await listRoute(req("GET", "/api/staff", { cookie: smCookie }))).json();
    expect(json.staff).toEqual([
      { id: imranId, name: "Imran", roleKey: "cashier", consented: true },
      { id: expect.any(String), name: "Kavita", roleKey: "floor_stock", consented: false },
    ]);
  });

  it("demo context: id, name, roleKey only", async () => {
    const json = await (await listRoute(req("GET", "/api/staff?biz=hotel-kesar"))).json();
    expect(json.staff).toEqual([
      { id: "staff-ravi", name: "Ravi", roleKey: "front_desk" },
      { id: "staff-pooja", name: "Pooja", roleKey: "front_desk" },
    ]);
  });

  it("no session gives 401", async () => {
    const res = await listRoute(req("GET", "/api/staff"));
    expect(res.status).toBe(401);
  });
});

describe("POST and DELETE permissions (R2-7.6, AC-22)", () => {
  it("demo context, staff-mode and staff contexts get 403 for add and remove", async () => {
    const smCookie = await createSession(db.sql, a.owner.id, a.business.id, AT, true);
    const staffId = (await db.sql.query<{ id: string }>("select id from users where phone = '9111111112'"))[0].id;
    await db.sql.query("insert into consents (user_id, notice_version, consented_at) values ($1, '1', $2)", [staffId, AT]);
    const staffCookie = await createSession(db.sql, staffId, a.business.id, AT, false);
    const body = { name: "New", phone: "9555555555", email: null, roleKey: "front_desk" };

    const demoAdd = await addRoute(req("POST", "/api/staff?biz=hotel-kesar", { body }));
    expect(demoAdd.status).toBe(403);
    const demoRemove = await removeRoute(req("DELETE", "/api/staff/staff-ravi?biz=hotel-kesar"), params("staff-ravi"));
    expect(demoRemove.status).toBe(403);
    for (const cookie of [smCookie, staffCookie]) {
      expect((await addRoute(req("POST", "/api/staff", { cookie, body }))).status).toBe(403);
      expect((await removeRoute(req("DELETE", `/api/staff/${staffId}`, { cookie }), params(staffId))).status).toBe(403);
    }
    expect(await count("select count(*)::int as n from users where phone = '9555555555'")).toBe(0);
    expect(await count("select count(*)::int as n from users where id = 'staff-ravi' and removed_at is null")).toBe(1);
  });
});
