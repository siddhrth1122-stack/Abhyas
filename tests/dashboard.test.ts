import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "../src/app/api/dashboard/route";
import { setSqlForTests } from "../src/lib/server/db/client";
import { hotelPack } from "../src/lib/seed/packs/hotel";
import { createTestDb, setClockForTests, type TestDb } from "./helpers/testDb";

// R1 AC-49 (dashboard part, kept): one row per staff member and situation with at least one attempt, with best
// score, pass status (any attempt passed) and attempt count, in staff then situation order (R1 AD-11).
// AC-47 (server part): filters by staff, situation and IST date range; values equal those computed from the database.
// AC-48 (server part): usage of this IST month and each staff member's last practice date.

const AT = new Date("2026-12-10T06:30:00Z"); // 12:00 IST
let db: TestDb;

beforeEach(async () => {
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  db = await createTestDb({ now: AT });
  setClockForTests(AT);
  // Only Ravi's attempts below, so the reference covers the filters; Pooja's 7 seeded attempts stay.
});
afterEach(async () => {
  await db.close();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

let n = 0;
async function insert(staffId: string, situationIndex: number, score: number, startedAt: string): Promise<void> {
  const s = hotelPack[situationIndex];
  n += 1;
  await db.sql.query(
    `insert into attempts (id, business_id, staff_id, situation_id, persona_id, lang, mode, started_at, ended_at,
       duration_sec, end_reason, push_to_talk_used, turns, result, score, passed, feedback, scoring_source, metered,
       minutes, created_at)
     values ($1, 'hotel-kesar', $2, $3, $4, 'hinglish', 'demo', $5, $5, 60, 'end_button', false, '[]',
       $6, $7, $8, '{"text":"x","lang":"hinglish"}', 'keyword', false, 0, $9)`,
    [
      `att_test_${n}`,
      staffId,
      s.id,
      s.personas[0].id,
      startedAt,
      JSON.stringify({ actions: [], banned: [], score, passed: score >= 60 }),
      score,
      score >= 60,
      AT,
    ],
  );
}

type Row = { staffId: string; situationId: string; bestScore: number; passed: boolean; attempts: number };

// Reference computation straight from the attempts table, staff order (created_at, id), then situation sort order.
async function expected(f: { staffId?: string; situationId?: string; from?: string; to?: string }): Promise<Row[]> {
  const attempts = await db.sql.query<{ staff_id: string; situation_id: string; score: number; passed: boolean; started_at: Date }>(
    "select staff_id, situation_id, score, passed, started_at from attempts where business_id = 'hotel-kesar'",
  );
  const staff = await db.sql.query<{ id: string }>("select id from users where business_id = 'hotel-kesar' and role = 'staff' order by created_at, id");
  const situations = await db.sql.query<{ id: string }>("select id from situations where business_id = 'hotel-kesar' order by sort_order, id");
  const istDay = (d: Date) => new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10);
  const rows: Row[] = [];
  for (const st of staff) {
    for (const si of situations) {
      const list = attempts.filter(
        (a) =>
          a.staff_id === st.id &&
          a.situation_id === si.id &&
          (!f.staffId || a.staff_id === f.staffId) &&
          (!f.situationId || a.situation_id === f.situationId) &&
          (!f.from || istDay(a.started_at) >= f.from) &&
          (!f.to || istDay(a.started_at) <= f.to),
      );
      if (list.length === 0) continue;
      rows.push({
        staffId: st.id,
        situationId: si.id,
        bestScore: Math.max(...list.map((a) => a.score)),
        passed: list.some((a) => a.passed),
        attempts: list.length,
      });
    }
  }
  return rows;
}

const get = async (query = "") => {
  const res = await GET(new Request(`http://localhost/api/dashboard?biz=hotel-kesar${query}`));
  expect(res.status).toBe(200);
  return res.json();
};

describe("GET /api/dashboard", () => {
  it("rows match the database, in staff then situation order (R1 AC-49, AD-11)", async () => {
    await insert("staff-ravi", 1, 40, "2026-12-08T05:00:00Z");
    await insert("staff-ravi", 0, 55, "2026-12-08T06:00:00Z");
    await insert("staff-ravi", 0, 85, "2026-12-09T06:00:00Z");
    await insert("staff-pooja", 0, 30, "2026-12-09T07:00:00Z");
    const body = await get();
    expect(body.rows.map(({ staffId, situationId, bestScore, passed, attempts }: Row) => ({ staffId, situationId, bestScore, passed, attempts }))).toEqual(
      await expected({}),
    );
    expect(body.rows[0]).toEqual({
      staffId: "staff-ravi",
      staffName: "Ravi",
      situationId: hotelPack[0].id,
      situationTitle: hotelPack[0].title,
      bestScore: 85,
      passed: true,
      attempts: 2,
      removed: false,
    });
    expect(body.rows[2]).toMatchObject({ staffId: "staff-pooja", situationId: hotelPack[0].id, bestScore: 100, attempts: 2 });
  });

  it("AC-47: staff, situation and IST date filters (inclusive days on startedAt) equal the database computation", async () => {
    await insert("staff-ravi", 0, 55, "2026-12-07T18:29:59Z"); // 7 Dec 23:59:59 IST
    await insert("staff-ravi", 0, 65, "2026-12-07T18:30:00Z"); // 8 Dec 00:00 IST
    await insert("staff-ravi", 1, 20, "2026-12-08T18:29:59Z"); // 8 Dec 23:59:59 IST
    await insert("staff-ravi", 1, 90, "2026-12-08T18:30:00Z"); // 9 Dec IST
    const filters = [
      { staffId: "staff-ravi" },
      { situationId: hotelPack[1].id },
      { from: "2026-12-08", to: "2026-12-08" },
      { from: "2026-12-08" },
      { to: "2026-12-07" },
      { staffId: "staff-pooja", situationId: hotelPack[2].id },
      { staffId: "staff-unknown" },
    ];
    for (const f of filters) {
      const q = Object.entries(f).map(([k, v]) => `&${k}=${v}`).join("");
      const body = await get(q);
      expect(body.rows.map(({ staffId, situationId, bestScore, passed, attempts }: Row) => ({ staffId, situationId, bestScore, passed, attempts }))).toEqual(
        await expected(f),
      );
    }
    const day = await get("&staffId=staff-ravi&from=2026-12-08&to=2026-12-08");
    expect(day.rows.map((r: Row) => [r.situationId, r.bestScore, r.attempts])).toEqual([
      [hotelPack[0].id, 65, 1],
      [hotelPack[1].id, 20, 1],
    ]);
  });

  it("rejects a malformed date with 400 bad_request", async () => {
    const res = await GET(new Request("http://localhost/api/dashboard?biz=hotel-kesar&from=8-12-2026"));
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("bad_request");
  });

  it("keeps rows of removed staff with removed true; the staff list has active staff only", async () => {
    await insert("staff-ravi", 0, 70, "2026-12-09T06:00:00Z");
    await db.sql.query("update users set removed_at = $1 where id = 'staff-ravi'", [AT]);
    const body = await get();
    expect(body.rows[0]).toMatchObject({ staffId: "staff-ravi", staffName: "Ravi", removed: true });
    expect(body.staff.map((s: { id: string }) => s.id)).toEqual(["staff-pooja"]);
  });

  it("AC-48: staff list with last practice (ignores filters) and usage of this IST month", async () => {
    await insert("staff-ravi", 0, 70, "2026-12-09T06:00:00Z");
    await insert("staff-ravi", 1, 70, "2026-12-01T06:00:00Z");
    await db.sql.query(
      "insert into usage_ledger (pool, business_id, attempt_id, month, minutes, created_at) values ('demo', 'swad-restaurant', null, '2026-12', 7, $1), ('demo', 'hotel-kesar', null, '2026-11', 50, $1)",
      [AT],
    );
    const body = await get("&staffId=staff-pooja&from=2026-12-01&to=2026-12-01");
    const lastPooja = await db.sql.query<{ m: Date }>("select max(started_at) as m from attempts where staff_id = 'staff-pooja'");
    expect(body.staff).toEqual([
      { id: "staff-ravi", name: "Ravi", roleKey: "front_desk", phone: null, lastPracticeAt: "2026-12-09T06:00:00.000Z" },
      { id: "staff-pooja", name: "Pooja", roleKey: "front_desk", phone: null, lastPracticeAt: lastPooja[0].m.toISOString() },
    ]);
    expect(body.usage).toEqual({ used: 7, included: 1500, pool: "demo", warn: false, blocked: false, nextMonthStart: "2027-01-01" });
  });

  it("returns 500 internal when the database cannot be reached", async () => {
    setSqlForTests(null);
    vi.stubEnv("DATABASE_URL", "");
    const res = await GET(new Request("http://localhost/api/dashboard?biz=hotel-kesar"));
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({ error: { code: "internal" } });
  });
});
