import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PATCH as planRoute } from "../src/app/api/business/plan/route";
import { setClockForTests } from "../src/lib/server/clock";
import { createTestDb, type TestDb } from "./helpers/testDb";
import { createOwnerBusiness, createSession, type OwnerBiz } from "./helpers/ownerSession";

// AC-33 API part: PATCH /api/business/plan changes included minutes at once (spec 5.5, architecture R2-8.3).

const AT = new Date("2026-12-10T06:30:00Z");

let db: TestDb;
let a: OwnerBiz;

beforeAll(async () => {
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  db = await createTestDb({ now: AT });
  setClockForTests(AT);
  a = await createOwnerBusiness(db.sql, { name: "Hotel A", phone: "9000000001", at: AT });
  await db.sql.query(
    "insert into usage_ledger (pool, business_id, attempt_id, month, minutes, created_at) values ($1, $1, null, '2026-12', 130, $2)",
    [a.business.id, AT],
  );
});
afterAll(async () => {
  await db.close();
  vi.restoreAllMocks();
});

function req(path: string, opts: { cookie?: string; body?: unknown } = {}): Request {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (opts.cookie) headers.cookie = opts.cookie;
  return new Request(`http://localhost:3000${path}`, { method: "PATCH", headers, body: JSON.stringify(opts.body ?? {}) });
}

describe("AC-33 plan change", () => {
  it("changes the plan and the included minutes at once", async () => {
    const res = await planRoute(req("/api/business/plan", { cookie: a.ownerCookie, body: { plan: "starter" } }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.business).toMatchObject({ id: a.business.id, plan: "starter" });
    expect(json.usage).toEqual({ used: 130, included: 500, pool: "business", warn: false, blocked: false, nextMonthStart: "2027-01-01" });
    expect((await db.sql.query<{ plan: string }>("select plan from businesses where id = $1", [a.business.id]))[0].plan).toBe("starter");

    const back = await (await planRoute(req("/api/business/plan", { cookie: a.ownerCookie, body: { plan: "lite" } }))).json();
    expect(back.usage).toMatchObject({ used: 130, included: 150, warn: true, blocked: false });
  });

  it("an unknown plan or missing field gives 400", async () => {
    for (const body of [{ plan: "gold" }, {}]) {
      const res = await planRoute(req("/api/business/plan", { cookie: a.ownerCookie, body }));
      expect(res.status).toBe(400);
      expect((await res.json()).error.code).toBe("bad_request");
    }
  });

  it("demo, staff mode and staff get 403; no session gets 401", async () => {
    const demo = await planRoute(req("/api/business/plan?biz=hotel-kesar", { body: { plan: "growth" } }));
    expect(demo.status).toBe(403);
    const sm = await createSession(db.sql, a.owner.id, a.business.id, AT, true);
    await db.sql.query(
      "insert into users (id, business_id, role, name, role_key, phone, email, created_at) values ('usr_bbbbbbbbbbbbbbb1', $1, 'staff', 'S', 'front_desk', '9111111111', null, $2)",
      [a.business.id, AT],
    );
    await db.sql.query("insert into consents (user_id, notice_version, consented_at) values ('usr_bbbbbbbbbbbbbbb1', '1', $1)", [AT]);
    const st = await createSession(db.sql, "usr_bbbbbbbbbbbbbbb1", a.business.id, AT, false);
    for (const cookie of [sm, st]) {
      expect((await planRoute(req("/api/business/plan", { cookie, body: { plan: "growth" } }))).status).toBe(403);
    }
    expect((await planRoute(req("/api/business/plan", { body: { plan: "growth" } }))).status).toBe(401);
    expect((await db.sql.query<{ plan: string | null }>("select plan from businesses where id = 'hotel-kesar'"))[0].plan).toBeNull();
    expect((await db.sql.query<{ plan: string }>("select plan from businesses where id = $1", [a.business.id]))[0].plan).toBe("lite");
  });
});
