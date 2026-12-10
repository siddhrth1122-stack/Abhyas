import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "../src/app/api/export/route";
import { POST as addStaff } from "../src/app/api/staff/route";
import { encodeCsv } from "../src/lib/csv";
import { hotelPack } from "../src/lib/seed/packs/hotel";
import { setClockForTests } from "../src/lib/server/clock";
import { createOwnerBusiness, createSession } from "./helpers/ownerSession";
import { createTestDb, type TestDb } from "./helpers/testDb";

// AC-49: CSV export for an IST date range has the exact header of spec 5.8 and one row per attempt of this business in
// the range (removed staff included); RFC 4180 quoting and CRLF; a staff session gets 403.

const AT = new Date("2026-12-10T06:30:00Z");
const HEADER = "staff,situation,persona,score,pass,date,duration_sec";
let db: TestDb;

beforeEach(async () => {
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  db = await createTestDb({ now: AT });
  setClockForTests(AT);
});
afterEach(async () => {
  await db.close();
  vi.restoreAllMocks();
});

let n = 0;
async function insert(staffId: string, si: number, score: number, startedAt: string, duration = 61): Promise<void> {
  const s = hotelPack[si];
  n += 1;
  await db.sql.query(
    `insert into attempts (id, business_id, staff_id, situation_id, persona_id, lang, mode, started_at, ended_at,
       duration_sec, end_reason, push_to_talk_used, turns, result, score, passed, feedback, scoring_source, metered,
       minutes, created_at)
     values ($1, 'hotel-kesar', $2, $3, $4, 'hinglish', 'demo', $5, $5, $6, 'end_button', false, '[]',
       '{}', $7, $8, '{"text":"x","lang":"hinglish"}', 'keyword', false, 0, $5)`,
    [`att_csv_${n}`, staffId, s.id, s.personas[0].id, startedAt, duration, score, score >= 60],
  );
}

const get = (q: string, cookie?: string) =>
  GET(new Request(`http://localhost/api/export?${q}`, { headers: cookie ? { cookie } : {} }));

describe("GET /api/export (AC-49)", () => {
  it("has the exact header, one row per attempt in the IST range (inclusive), IST dates with +05:30, CRLF", async () => {
    await db.sql.query("delete from attempts where business_id = 'hotel-kesar'");
    await insert("staff-ravi", 0, 80, "2026-12-07T18:29:59Z"); // 7 Dec 23:59:59 IST: out
    await insert("staff-ravi", 0, 70, "2026-12-07T18:30:00Z"); // 8 Dec 00:00:00 IST: in
    await insert("staff-pooja", 1, 40, "2026-12-09T06:00:00Z", 90);
    await insert("staff-ravi", 1, 20, "2026-12-09T18:29:59Z"); // 9 Dec 23:59:59 IST: in
    await insert("staff-ravi", 1, 99, "2026-12-09T18:30:00Z"); // 10 Dec IST: out
    await db.sql.query("update users set removed_at = $1 where id = 'staff-pooja'", [AT]);
    const res = await get("biz=hotel-kesar&from=2026-12-08&to=2026-12-09");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="abhyaas-2026-12-08-2026-12-09.csv"');
    const text = await res.text();
    expect(text.startsWith(`${HEADER}\r\n`)).toBe(true);
    expect(text.endsWith("\r\n")).toBe(true);
    const lines = text.split("\r\n").slice(0, -1);
    expect(lines).toHaveLength(4);
    const p0 = hotelPack[0].personas[0].name;
    const p1 = hotelPack[1].personas[0].name;
    const row = (...f: (string | number | boolean)[]) => encodeCsv([f]).slice(0, -2);
    expect(lines[1]).toBe(row("Ravi", hotelPack[0].title.en, p0, 70, true, "2026-12-08T00:00:00+05:30", 61));
    expect(lines[2]).toBe(row("Pooja", hotelPack[1].title.en, p1, 40, false, "2026-12-09T11:30:00+05:30", 90));
    expect(lines[3]).toBe(row("Ravi", hotelPack[1].title.en, p1, 20, false, "2026-12-09T23:59:59+05:30", 61));
  });

  it("quotes fields with comma, quote or line break", async () => {
    await db.sql.query("delete from attempts where business_id = 'hotel-kesar'");
    await db.sql.query("update users set name = 'Ravi, \"RK\"' where id = 'staff-ravi'");
    await insert("staff-ravi", 0, 70, "2026-12-08T06:00:00Z");
    const text = await (await get("biz=hotel-kesar&from=2026-12-08&to=2026-12-08")).text();
    expect(text.split("\r\n")[1].startsWith('"Ravi, ""RK""",')).toBe(true);
    expect(encodeCsv([["a,b", 'c"d', "e\nf", "g\rh", "plain", 3, true]])).toBe('"a,b","c""d","e\nf","g\rh",plain,3,true\r\n');
  });

  it("needs both dates (400) and a staff session gets 403", async () => {
    expect((await get("biz=hotel-kesar&from=2026-12-08")).status).toBe(400);
    const owner = await createOwnerBusiness(db.sql, { name: "Hotel A", phone: "9000000001", at: AT });
    const added = await addStaff(
      new Request("http://localhost:3000/api/staff", {
        method: "POST",
        headers: { cookie: owner.ownerCookie, "content-type": "application/json" },
        body: JSON.stringify({ name: "Meera", phone: "9111111111", email: "meera@example.com", roleKey: "front_desk" }),
      }),
    );
    const addedJson = await added.json();
    expect(addedJson).toHaveProperty("staff");
    const staffId: string = addedJson.staff.id;
    await db.sql.query("insert into consents (user_id, notice_version, consented_at) values ($1, '1', $2)", [staffId, AT]);
    const staffCookie = await createSession(db.sql, staffId, owner.business.id, AT, false);
    expect((await get("from=2026-12-01&to=2026-12-10", staffCookie)).status).toBe(403);
    expect((await get("from=2026-12-01&to=2026-12-10", owner.ownerCookie)).status).toBe(200);
  });
});
