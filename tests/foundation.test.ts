import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as configRoute } from "../src/app/api/config/route";
import { PACKS, ROLES_BY_TYPE } from "../src/lib/businessTypes";
import { getConfig } from "../src/lib/server/config";
import { fromPglite } from "../src/lib/server/db/client";
import { ensureSchema } from "../src/lib/server/db/migrate";
import { DEMO_BUSINESSES, seedDemoIfMissing } from "../src/lib/server/db/seed";
import { listDemoBusinesses } from "../src/lib/server/db/businesses";
import { listStaff } from "../src/lib/server/db/users";
import { hotelPack } from "../src/lib/seed/packs/hotel";
import { seedDb } from "../src/lib/seed/seed";
import type { Result, Turn } from "../src/lib/types";
import { createTestDb, type TestDb } from "./helpers/testDb";

// AC-1 (config part), AC-2 (seed contents and idempotent re-seed, on PGlite), AC-21 (schema part), AC-44 (data part).

const SEED_TIME = new Date("2026-12-10T06:30:00Z"); // 12:00 IST on 10 December 2026

let db: TestDb;
beforeAll(async () => {
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  db = await createTestDb({ now: SEED_TIME });
});
afterAll(async () => {
  await db.close();
  vi.restoreAllMocks();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

async function count(sql: string, params: unknown[] = []): Promise<number> {
  const rows = await db.sql.query<{ n: number }>(sql, params);
  return rows[0].n;
}

describe("AC-1 config: OTP mode demo, no database access", () => {
  function clearEnv() {
    for (const k of ["OTP_MODE", "VERCEL", "BREVO_API_KEY", "OTP_EMAIL_FROM", "VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY"]) vi.stubEnv(k, "");
  }

  it("reports OTP mode demo with sign-in on by default (demo setup)", async () => {
    clearEnv();
    vi.stubEnv("DATABASE_URL", "postgres://dummy:dummy@127.0.0.1:1/none");
    expect(getConfig().auth).toEqual({ otpMode: "demo", signIn: true, trial: false });
    const res = configRoute();
    expect(res.status).toBe(200);
    expect((await res.json()).auth).toEqual({ otpMode: "demo", signIn: true, trial: false });
  });

  it("docker-compose OTP_MODE=demo gives demo; on Vercel demo mode turns sign-in off", () => {
    clearEnv();
    vi.stubEnv("OTP_MODE", "demo");
    expect(getConfig().auth).toEqual({ otpMode: "demo", signIn: true, trial: false });
    vi.stubEnv("VERCEL", "1");
    expect(getConfig().auth).toEqual({ otpMode: "demo", signIn: false, trial: false });
  });
});

describe("AC-2 seed contents", () => {
  it("holds the 7 demo businesses of OQ-6 in order", async () => {
    const list = await listDemoBusinesses();
    expect(list.map((b) => [b.id, b.name, b.city, b.type, b.customTypeName, b.plan, b.isDemo])).toEqual([
      ["hotel-kesar", "Hotel Kesar", "Jaipur", "hotel", null, null, true],
      ["swad-restaurant", "Swad Restaurant", "Lucknow", "restaurant", null, null, true],
      ["sharma-general-store", "Sharma General Store", "Kanpur", "retail", null, null, true],
      ["roop-salon", "Roop Salon", "Bhopal", "salon", null, null, true],
      ["sehat-clinic", "Sehat Clinic", "Nagpur", "clinic", null, null, true],
      ["fit-zone-gym", "Fit Zone Gym", "Patna", "gym", null, null, true],
      ["mobile-repair-centre", "Mobile Repair Centre", "Agra", "custom", "Mobile repair", null, true],
    ]);
  });

  it("holds the staff of each demo business in R2-5.3 order, with role keys of the type, no phone and no email", async () => {
    const expected: Record<string, [string, string, string][]> = {
      "hotel-kesar": [["staff-ravi", "Ravi", "front_desk"], ["staff-pooja", "Pooja", "front_desk"]],
      "swad-restaurant": [["staff-arjun", "Arjun", "waiter"], ["staff-neha", "Neha", "counter_staff"]],
      "sharma-general-store": [["staff-imran", "Imran", "cashier"], ["staff-kavita", "Kavita", "floor_stock"]],
      "roop-salon": [["staff-sana", "Sana", "receptionist"], ["staff-rohit", "Rohit", "stylist_therapist"]],
      "sehat-clinic": [["staff-meena", "Meena", "receptionist"], ["staff-vikas", "Vikas", "pharmacy_counter"]],
      "fit-zone-gym": [["staff-karan", "Karan", "front_desk"], ["staff-priya", "Priya", "trainer"]],
      "mobile-repair-centre": [["staff-amit", "Amit", "staff"], ["staff-sunita", "Sunita", "staff"]],
    };
    for (const demo of DEMO_BUSINESSES) {
      const staff = await listStaff(demo.id);
      expect(staff.map((s) => [s.id, s.name, s.roleKey])).toEqual(expected[demo.id]);
      for (const s of staff) {
        expect(s.phone).toBeNull();
        expect(s.email).toBeNull();
        expect(ROLES_BY_TYPE[demo.type]).toContain(s.roleKey);
      }
    }
    expect(await count("select count(*)::int as n from users where role = 'owner'")).toBe(0);
  });

  it("holds each business's starter situations and personas, in pack order and unchanged", async () => {
    for (const demo of DEMO_BUSINESSES) {
      const pack = PACKS[demo.type];
      const rows = await db.sql.query<{ id: string; source: string; content: Record<string, unknown> }>(
        "select id, source, content from situations where business_id = $1 order by sort_order",
        [demo.id],
      );
      expect(rows.map((r) => r.id)).toEqual(pack.map((s) => s.id));
      for (const [i, s] of pack.entries()) {
        const { id: _id, personas, source, createdAt: _c, ...content } = s;
        expect(rows[i].source).toBe(source);
        expect(rows[i].content).toEqual(JSON.parse(JSON.stringify(content)));
        const prow = await db.sql.query<{ id: string; difficulty: string; content: Record<string, unknown> }>(
          "select id, difficulty, content from personas where business_id = $1 and situation_id = $2 order by id",
          [demo.id, s.id],
        );
        const want = [...personas].sort((a, b) => (a.id < b.id ? -1 : 1));
        expect(prow.map((p) => [p.id, p.difficulty])).toEqual(want.map((p) => [p.id, p.difficulty]));
        for (const [j, p] of want.entries()) {
          const { id: _pid, difficulty: _d, ...pc } = p;
          expect(prow[j].content).toEqual(JSON.parse(JSON.stringify(pc)));
        }
      }
    }
    // Hotel: the existing 7 seed situations (spec 5.1), sit-early-checkin first.
    expect(hotelPack).toBe(seedDb.situations);
    expect(await count("select count(*)::int as n from situations where business_id = 'hotel-kesar'")).toBe(7);
    expect(await count("select count(*)::int as n from personas where business_id = 'hotel-kesar'")).toBe(21);
  });

  it("re-seeding is idempotent: nothing is added or changed, existing rows are kept", async () => {
    await db.sql.query("update situations set sort_order = 99 where business_id = 'hotel-kesar' and id = 'sit-early-checkin'");
    const before = await count("select count(*)::int as n from users") + 1000 * (await count("select count(*)::int as n from situations"));
    expect(await seedDemoIfMissing(db.sql, new Date("2026-12-11T06:30:00Z"))).toEqual([]);
    const after = await count("select count(*)::int as n from users") + 1000 * (await count("select count(*)::int as n from situations"));
    expect(after).toBe(before);
    expect(await count("select sort_order as n from situations where business_id = 'hotel-kesar' and id = 'sit-early-checkin'")).toBe(99);
    expect(await count("select count(*)::int as n from attempts")).toBe(7);
    await db.sql.query("update situations set sort_order = 0 where business_id = 'hotel-kesar' and id = 'sit-early-checkin'");
  });

  it("a restart re-runs the migration runner and the seed without error or duplicates", async () => {
    const again = fromPglite(db.pglite); // a new process sees the same database
    await ensureSchema(again);
    expect(await seedDemoIfMissing(again, SEED_TIME)).toEqual([]);
    expect(await count("select count(*)::int as n from schema_migrations")).toBe(2);
    expect(await count("select count(*)::int as n from businesses")).toBe(7);
  });

  it("a missing demo business is seeded again on start, others are not touched", async () => {
    const fresh = await createTestDb({ now: SEED_TIME });
    try {
      await fresh.sql.query("delete from businesses where id = 'roop-salon'");
      expect(await seedDemoIfMissing(fresh.sql, SEED_TIME)).toEqual(["roop-salon"]);
      const rows = await fresh.sql.query<{ n: number }>("select count(*)::int as n from businesses where is_demo");
      expect(rows[0].n).toBe(7);
    } finally {
      await fresh.close();
    }
    // createTestDb installed and close() removed the test Sql; put the file's database back.
    const { setSqlForTests } = await import("../src/lib/server/db/client");
    setSqlForTests(db.sql);
  });
});

describe("AC-21 schema: no table or column holds audio", () => {
  it("has no bytea column", async () => {
    expect(await count("select count(*)::int as n from information_schema.columns where table_schema = 'public' and data_type = 'bytea'")).toBe(0);
    expect(await count("select count(*)::int as n from information_schema.tables where table_schema = 'public'")).toBeGreaterThanOrEqual(16);
  });
});

describe("AC-44 data: the Hotel demo business has a certified staff member", () => {
  type Row = {
    id: string;
    staff_id: string;
    situation_id: string;
    persona_id: string;
    started_at: Date;
    score: number;
    passed: boolean;
    mode: string;
    scoring_source: string;
    metered: boolean;
    minutes: number;
    turns: Turn[];
    result: Result;
  };

  it("seeds Pooja's 7 passing attempts, one per Hotel starter situation, the last one yesterday in IST", async () => {
    const rows = await db.sql.query<Row>("select * from attempts where business_id = 'hotel-kesar' order by started_at");
    expect(rows.map((r) => r.id)).toEqual([1, 2, 3, 4, 5, 6, 7].map((n) => `att_seed_pooja_${n}`));
    expect(rows.map((r) => r.situation_id)).toEqual(hotelPack.map((s) => s.id));
    for (const [i, r] of rows.entries()) {
      const situation = hotelPack[i];
      expect(r.staff_id).toBe("staff-pooja");
      expect(r.persona_id).toBe(situation.personas.find((p) => p.difficulty === "easy")!.id);
      expect([r.score, r.passed, r.mode, r.scoring_source, r.metered, r.minutes]).toEqual([100, true, "demo", "keyword", false, 0]);
      expect(r.result.actions.every((a) => a.done)).toBe(true);
      expect(r.result.actions.map((a) => a.actionId)).toEqual(situation.actions.map((a) => a.id));
      expect(r.turns.filter((t) => t.speaker === "staff").map((t) => t.text)).toEqual(situation.actions.map((a) => a.suggestedLine.en));
      // 7, 6, ... 1 days before the seed time, at 11:00 IST (05:30 UTC).
      expect(r.started_at.toISOString()).toBe(`2026-12-0${3 + i}T05:30:00.000Z`);
    }
    expect(await count("select count(*)::int as n from usage_ledger")).toBe(0);
  });
});
