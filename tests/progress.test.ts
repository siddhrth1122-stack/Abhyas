import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as progressRoute } from "../src/app/api/progress/route";
import { setClockForTests } from "../src/lib/server/clock";
import { addStaff } from "../src/lib/server/db/users";
import { istDate } from "../src/lib/time/ist";
import { createOwnerBusiness, createSession } from "./helpers/ownerSession";
import { createTestDb, type TestDb } from "./helpers/testDb";

// AC-41: the progress screen's data holds, per staff member and situation, the best score per IST week; values equal
// those computed from the database. A staff session asking for another staff member's progress gets 403.

const AT = new Date("2026-12-10T06:30:00Z");
let db: TestDb;
let ownerCookie: string;
let staffModeCookie: string;
let staffCookie: string;
let staff1: string;
let staff2: string;
let bStaff: string;
let situations: string[];

async function personaOf(businessId: string, situationId: string): Promise<string> {
  const rows = await db.sql.query<{ id: string }>("select id from personas where business_id = $1 and situation_id = $2 order by id limit 1", [businessId, situationId]);
  return rows[0].id;
}

async function attempt(businessId: string, staffId: string, situationId: string, startedAt: string, score: number): Promise<void> {
  const at = new Date(startedAt);
  await db.sql.query(
    `insert into attempts (id, business_id, staff_id, situation_id, persona_id, lang, mode, started_at, ended_at, duration_sec,
       end_reason, push_to_talk_used, turns, result, score, passed, feedback, scoring_source, metered, minutes, created_at)
     values ($1, $2, $3, $4, $5, 'en', 'demo', $6, $6, 10, 'end_button', false, '[]', '{}', $7, $8, '{}', 'keyword', false, 0, $6)`,
    [`att-${businessId}-${staffId}-${situationId}-${startedAt}`, businessId, staffId, situationId, await personaOf(businessId, situationId), at, score, score >= 60],
  );
}

function req(query: string, cookie?: string): Request {
  return new Request(`http://localhost/api/progress${query}`, { headers: cookie ? { cookie } : {} });
}

// Independent computation: IST calendar date of the attempt, then the Monday of that date's week.
function mondayOf(startedAt: Date): string {
  const d = new Date(`${istDate(startedAt)}T00:00:00Z`);
  const back = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - back * 86_400_000).toISOString().slice(0, 10);
}

beforeAll(async () => {
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  db = await createTestDb({ now: AT });
  setClockForTests(AT);
  const a = await createOwnerBusiness(db.sql, { name: "Hotel A", phone: "9000000001", at: AT });
  const b = await createOwnerBusiness(db.sql, { name: "Hotel B", phone: "9000000002", at: AT });
  ownerCookie = a.ownerCookie;
  const ids: string[] = [];
  for (const [biz, owner, phone] of [[a.business.id, a.owner.id, 9000000011], [a.business.id, a.owner.id, 9000000012], [b.business.id, b.owner.id, 9000000021]] as const) {
    const out = await addStaff(biz, owner, { name: `Staff ${phone}`, phone: String(phone), email: null, roleKey: "front_desk" }, new Date(AT.getTime() + ids.length));
    if ("error" in out) throw new Error(out.error);
    ids.push(out.staff.id);
  }
  [staff1, staff2, bStaff] = ids;
  await db.sql.query("insert into consents (user_id, notice_version, consented_at) values ($1, '1', $2)", [staff1, AT]);
  staffCookie = await createSession(db.sql, staff1, a.business.id, AT, false);
  staffModeCookie = await createSession(db.sql, a.owner.id, a.business.id, AT, true);
  const sit = await db.sql.query<{ id: string }>("select id from situations where business_id = $1 order by sort_order", [a.business.id]);
  situations = sit.map((s) => s.id);
  const bsit = await db.sql.query<{ id: string }>("select id from situations where business_id = $1 order by sort_order", [b.business.id]);
  const biz = a.business.id;
  // IST: Mon 30 Nov 10:00, Wed 2 Dec 10:00, Sun 6 Dec 23:30 (still the week of 30 Nov), Mon 7 Dec 00:10 (next week), Tue 8 Dec.
  await attempt(biz, staff1, situations[0], "2026-11-30T04:30:00Z", 45);
  await attempt(biz, staff1, situations[0], "2026-12-02T04:30:00Z", 80);
  await attempt(biz, staff1, situations[1], "2026-12-06T18:00:00Z", 65);
  await attempt(biz, staff1, situations[1], "2026-12-06T18:40:00Z", 30);
  await attempt(biz, staff1, situations[0], "2026-12-08T04:30:00Z", 70);
  await attempt(biz, staff2, situations[2], "2026-12-03T04:30:00Z", 55);
  await attempt(b.business.id, bStaff, bsit[0].id, "2026-12-03T04:30:00Z", 99);
});
afterAll(async () => {
  await db.close();
  vi.restoreAllMocks();
});

type Body = { staff: { staffId: string; name: string; weeks: string[]; rows: { situationId: string; title: { en: string }; best: Record<string, number> }[] }[] };

describe("AC-41 progress values", () => {
  it("owner gets every staff member with the best score per IST week, equal to the values computed from the database", async () => {
    const res = await progressRoute(req("", ownerCookie));
    expect(res.status).toBe(200);
    const body = (await res.json()) as Body;
    expect(body.staff.map((s) => s.staffId)).toEqual([staff1, staff2]);

    const dbRows = await db.sql.query<{ staff_id: string; situation_id: string; started_at: Date; score: number }>(
      "select staff_id, situation_id, started_at, score from attempts where business_id = (select business_id from users where id = $1)",
      [staff1],
    );
    for (const s of body.staff) {
      const expected = new Map<string, Map<string, number>>();
      for (const r of dbRows.filter((x) => x.staff_id === s.staffId)) {
        const week = mondayOf(r.started_at);
        const bySit = expected.get(r.situation_id) ?? new Map<string, number>();
        bySit.set(week, Math.max(bySit.get(week) ?? 0, r.score));
        expected.set(r.situation_id, bySit);
      }
      expect(s.rows.map((r) => r.situationId).sort()).toEqual([...expected.keys()].sort());
      for (const r of s.rows) expect(r.best).toEqual(Object.fromEntries(expected.get(r.situationId)!));
      const weeks = [...new Set([...expected.values()].flatMap((m) => [...m.keys()]))].sort();
      expect(s.weeks).toEqual(weeks);
    }
    // Spelled out: Sunday 23:30 IST counts in the week of 30 Nov, Monday 00:10 IST in the week of 7 Dec.
    const one = body.staff[0];
    expect(one.weeks).toEqual(["2026-11-30", "2026-12-07"]);
    expect(one.rows.find((r) => r.situationId === situations[0])!.best).toEqual({ "2026-11-30": 80, "2026-12-07": 70 });
    expect(one.rows.find((r) => r.situationId === situations[1])!.best).toEqual({ "2026-11-30": 65, "2026-12-07": 30 });
    expect(one.rows).toHaveLength(2);
  });

  it("owner can ask for one staff member; a staff member of another business is 404", async () => {
    const one = (await (await progressRoute(req(`?staffId=${staff2}`, ownerCookie))).json()) as Body;
    expect(one.staff.map((s) => s.staffId)).toEqual([staff2]);
    expect((await progressRoute(req(`?staffId=${bStaff}`, ownerCookie))).status).toBe(404);
  });

  it("a staff session gets its own progress, with or without staffId, and 403 for another staff member", async () => {
    const own = (await (await progressRoute(req("", staffCookie))).json()) as Body;
    expect(own.staff.map((s) => s.staffId)).toEqual([staff1]);
    const ownById = (await (await progressRoute(req(`?staffId=${staff1}`, staffCookie))).json()) as Body;
    expect(ownById.staff).toEqual(own.staff);
    const other = await progressRoute(req(`?staffId=${staff2}`, staffCookie));
    expect(other.status).toBe(403);
    expect((await other.json()).error.code).toBe("forbidden");
  });

  it("staff mode needs staffId", async () => {
    expect((await progressRoute(req("", staffModeCookie))).status).toBe(400);
    const res = await progressRoute(req(`?staffId=${staff1}`, staffModeCookie));
    expect(res.status).toBe(200);
  });

  it("the Hotel demo shows the seeded staff member's weeks", async () => {
    const res = await progressRoute(req("?biz=hotel-kesar&staffId=staff-pooja"));
    expect(res.status).toBe(200);
    const body = (await res.json()) as Body;
    expect(body.staff[0].rows).toHaveLength(7);
    expect(body.staff[0].weeks.length).toBeGreaterThan(0);
  });
});
