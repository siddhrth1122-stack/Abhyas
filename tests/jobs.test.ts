import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as demoResetRoute } from "../src/app/api/cron/demo-reset/route";
import type { Sql } from "../src/lib/server/db/client";
import { DEMO_BUSINESSES } from "../src/lib/server/db/seed";
import { createTestDb, setClockForTests, type TestDb } from "./helpers/testDb";

// AC-32: calling the nightly reset job restores every demo business to the seed (staff, situations, attempts,
// including the seeded certified member) and leaves demo minute usage unchanged. The reset job also runs the daily
// cleanup as its last step (architecture AD-R2-20), which keeps rate-limit hits of the last hour (AD-R2-24).

const SEED_TIME = new Date("2026-12-08T06:30:00Z"); // 12:00 IST on 8 December 2026
const RESET_TIME = new Date("2026-12-09T21:45:00Z"); // 03:15 IST on 10 December 2026
const SECRET = "test-cron-secret-123";

let db: TestDb;
let reference: TestDb;
let referenceSnapshot: unknown;

const DEMO_IDS = DEMO_BUSINESSES.map((b) => b.id);

// Everything the seed writes for the demo businesses, except the businesses rows themselves.
async function snapshot(sql: Sql): Promise<unknown> {
  return {
    users: await sql.query("select * from users where business_id = any($1) order by business_id, id", [DEMO_IDS]),
    situations: await sql.query("select * from situations where business_id = any($1) order by business_id, id", [DEMO_IDS]),
    personas: await sql.query("select * from personas where business_id = any($1) order by business_id, situation_id, id", [DEMO_IDS]),
    attempts: await sql.query("select * from attempts where business_id = any($1) order by business_id, id", [DEMO_IDS]),
    consents: await sql.query("select c.* from consents c join users u on u.id = c.user_id where u.business_id = any($1)", [DEMO_IDS]),
  };
}

async function n(sql: string, params: unknown[] = []): Promise<number> {
  return (await db.sql.query<{ n: number }>(sql, params))[0].n;
}

function cronRequest(auth?: string): Request {
  const headers: Record<string, string> = {};
  if (auth !== undefined) headers.authorization = auth;
  return new Request("http://localhost/api/cron/demo-reset", { headers });
}

beforeAll(async () => {
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  // The seed as it would be written at the reset time, for comparison.
  reference = await createTestDb({ now: RESET_TIME });
  referenceSnapshot = await snapshot(reference.sql);
  await reference.close();
  db = await createTestDb({ now: SEED_TIME });
});
afterAll(async () => {
  await db.close();
  vi.restoreAllMocks();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("AC-32 nightly demo reset", () => {
  it("refuses the call without the right CRON_SECRET (401)", async () => {
    setClockForTests(RESET_TIME);
    vi.stubEnv("CRON_SECRET", "");
    expect((await demoResetRoute(cronRequest("Bearer "))).status).toBe(401);
    expect((await demoResetRoute(cronRequest())).status).toBe(401);
    vi.stubEnv("CRON_SECRET", SECRET);
    expect((await demoResetRoute(cronRequest())).status).toBe(401);
    expect((await demoResetRoute(cronRequest("Bearer wrong"))).status).toBe(401);
    expect((await demoResetRoute(cronRequest(SECRET))).status).toBe(401);
    expect(await n("select count(*)::int as n from job_runs")).toBe(0);
  });

  it("restores every demo business to the seed and leaves demo minute usage unchanged", async () => {
    const sql = db.sql;
    // Changes a jury member could make during the day.
    await sql.query(
      `insert into users (id, business_id, role, name, role_key, created_at) values ('usr_extra', 'hotel-kesar', 'staff', 'Extra', 'front_desk', $1)`,
      [SEED_TIME],
    );
    await sql.query("insert into consents (user_id, notice_version, consented_at) values ('staff-ravi', '1', $1)", [SEED_TIME]);
    await sql.query("delete from users where business_id = 'swad-restaurant' and id = 'staff-arjun'");
    await sql.query(
      `insert into situations (business_id, id, source, content, sort_order, created_at)
       select business_id, 'sit-0a1b2c', 'owner', content, 99, $1 from situations where business_id = 'roop-salon' order by sort_order limit 1`,
      [SEED_TIME],
    );
    await sql.query("delete from situations where business_id = 'sharma-general-store' and sort_order = 0");
    await sql.query("update attempts set score = 40, passed = false where id = 'att_seed_pooja_3'");
    await sql.query("delete from attempts where id = 'att_seed_pooja_7'");
    const hotelSituation = (await sql.query<{ situation_id: string; id: string }>(
      "select situation_id, id from personas where business_id = 'hotel-kesar' order by situation_id, id limit 1",
    ))[0];
    await sql.query(
      `insert into attempts (id, business_id, staff_id, situation_id, persona_id, lang, mode, started_at, ended_at,
         duration_sec, end_reason, push_to_talk_used, turns, result, score, passed, feedback, scoring_source, metered,
         minutes, created_at)
       values ('att_0123456789abcdef', 'hotel-kesar', 'staff-ravi', $1, $2, 'en', 'demo', $3, $3, 125, 'guest_closed',
         false, '[]', '{"actions":[],"banned":[],"score":70,"passed":true}', 70, true, '{"text":"","lang":"en"}', 'llm',
         true, 3, $3)`,
      [hotelSituation.situation_id, hotelSituation.id, SEED_TIME],
    );
    await sql.query(
      `insert into usage_ledger (pool, business_id, attempt_id, month, minutes, created_at)
       values ('demo', 'hotel-kesar', 'att_0123456789abcdef', '2026-12', 3, $1), ('demo', 'roop-salon', null, '2026-12', 5, $1)`,
      [SEED_TIME],
    );
    expect(await snapshot(sql)).not.toEqual(referenceSnapshot);
    const businessesBefore = await sql.query("select * from businesses order by id");

    setClockForTests(RESET_TIME);
    vi.stubEnv("CRON_SECRET", SECRET);
    const res = await demoResetRoute(cronRequest(`Bearer ${SECRET}`));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.skipped).toBeUndefined();
    expect(body.counts.businesses).toBe(DEMO_BUSINESSES.length);

    // Staff, situations, personas and attempts (with Pooja's certified set) equal a fresh seed at the reset time.
    expect(await snapshot(sql)).toEqual(referenceSnapshot);
    expect(await n("select count(*)::int as n from attempts where business_id = 'hotel-kesar' and staff_id = 'staff-pooja' and passed")).toBe(7);
    // Businesses rows are not touched.
    expect(await sql.query("select * from businesses order by id")).toEqual(businessesBefore);
    // Demo minute usage is unchanged; the ledger row of the deleted attempt keeps its minutes.
    expect(await n("select coalesce(sum(minutes), 0)::int as n from usage_ledger where pool = 'demo' and month = '2026-12'")).toBe(8);
    expect(await n("select count(*)::int as n from usage_ledger where attempt_id is not null")).toBe(0);
    // One run per IST day.
    const runs = await sql.query<{ job: string; run_key: string; status: string }>("select job, run_key, status from job_runs");
    expect(runs).toEqual([{ job: "demo-reset", run_key: "2026-12-10", status: "ok" }]);
  });

  it("a second call on the same IST day is skipped and changes nothing", async () => {
    await db.sql.query("delete from attempts where id = 'att_seed_pooja_1'");
    setClockForTests(new Date(RESET_TIME.getTime() + 30 * 60 * 1000));
    vi.stubEnv("CRON_SECRET", SECRET);
    const res = await demoResetRoute(cronRequest(`Bearer ${SECRET}`));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, skipped: "already_ran" });
    expect(await n("select count(*)::int as n from attempts where id = 'att_seed_pooja_1'")).toBe(0);
  });

  it("cleanup as its last step: expired OTP rows and signup tickets go, rate-limit hits of the last hour stay", async () => {
    const at = new Date("2026-12-10T21:40:00Z"); // 03:10 IST on 11 December 2026
    const minutes = (m: number) => new Date(at.getTime() + m * 60 * 1000);
    await db.sql.query("delete from rate_limit_hits");
    await db.sql.query(
      `insert into rate_limit_hits (bucket, at) values ('ip:1.2.3.4:otp', $1), ('ip:1.2.3.4:otp', $2), ('biz:hotel-kesar:paid', $3)`,
      [minutes(-61), minutes(-59), minutes(-1)],
    );
    await db.sql.query(
      `insert into otp_challenges (phone, purpose, target_email, code_hash, created_at, expires_at)
       values ('9876543210', 'login', 'a@example.com', 'h1', $1, $2), ('9876543211', 'login', 'b@example.com', 'h2', $3, $4)`,
      [minutes(-10), minutes(-5), minutes(-1), minutes(4)],
    );
    await db.sql.query(
      `insert into signup_tickets (token_hash, phone, email, notice_version, consented_at, created_at, expires_at)
       values ('t1', '9876543210', 'a@example.com', '1', $1, $1, $2), ('t2', '9876543211', 'b@example.com', '1', $3, $3, $4)`,
      [minutes(-40), minutes(-10), minutes(-5), minutes(25)],
    );
    setClockForTests(at);
    vi.stubEnv("CRON_SECRET", SECRET);
    const res = await demoResetRoute(cronRequest(`Bearer ${SECRET}`));
    expect(res.status).toBe(200);
    expect(await db.sql.query("select bucket, at from rate_limit_hits order by at")).toEqual([
      { bucket: "ip:1.2.3.4:otp", at: minutes(-59) },
      { bucket: "biz:hotel-kesar:paid", at: minutes(-1) },
    ]);
    expect((await db.sql.query<{ phone: string }>("select phone from otp_challenges")).map((r) => r.phone)).toEqual(["9876543211"]);
    expect((await db.sql.query<{ token_hash: string }>("select token_hash from signup_tickets")).map((r) => r.token_hash)).toEqual(["t2"]);
  });
});
