import "server-only";
import { PACKS, SHIPPED_TYPES } from "../../businessTypes";
import { buildFeedback } from "../../feedback/build";
import { addIstDays, istDate, istTime } from "../../time/ist";
import type { BusinessType, Result, RoleKey, Situation, Turn } from "../../types";
import { now } from "../clock";
import { log } from "../log";
import type { Sql } from "./client";

// Demo seed and starter packs (architecture R2-5.2, R2-5.3, spec 5.1, 5.2, OQ-6, OQ-7).
// The insert helpers are exported so the demo reset (jobs/demoReset.ts, assumptions.md D-8) inserts only through
// them and cannot drift from the seed (AC-32).

export type DemoStaff = { id: string; name: string; roleKey: RoleKey };
export type DemoBusiness = {
  id: string;
  name: string;
  city: string;
  type: BusinessType;
  customTypeName: string | null;
  demoOrder: number;
  staff: DemoStaff[];
};

// R2-5.3, in spec 5.1 order. Demo staff have no phone and no email (they cannot log in).
export const DEMO_BUSINESSES: DemoBusiness[] = [
  {
    id: "hotel-kesar",
    name: "Hotel Kesar",
    city: "Jaipur",
    type: "hotel",
    customTypeName: null,
    demoOrder: 1,
    staff: [
      { id: "staff-ravi", name: "Ravi", roleKey: "front_desk" },
      { id: "staff-pooja", name: "Pooja", roleKey: "front_desk" },
    ],
  },
  {
    id: "swad-restaurant",
    name: "Swad Restaurant",
    city: "Lucknow",
    type: "restaurant",
    customTypeName: null,
    demoOrder: 2,
    staff: [
      { id: "staff-arjun", name: "Arjun", roleKey: "waiter" },
      { id: "staff-neha", name: "Neha", roleKey: "counter_staff" },
    ],
  },
  {
    id: "sharma-general-store",
    name: "Sharma General Store",
    city: "Kanpur",
    type: "retail",
    customTypeName: null,
    demoOrder: 3,
    staff: [
      { id: "staff-imran", name: "Imran", roleKey: "cashier" },
      { id: "staff-kavita", name: "Kavita", roleKey: "floor_stock" },
    ],
  },
  {
    id: "roop-salon",
    name: "Roop Salon",
    city: "Bhopal",
    type: "salon",
    customTypeName: null,
    demoOrder: 4,
    staff: [
      { id: "staff-sana", name: "Sana", roleKey: "receptionist" },
      { id: "staff-rohit", name: "Rohit", roleKey: "stylist_therapist" },
    ],
  },
  {
    id: "sehat-clinic",
    name: "Sehat Clinic",
    city: "Nagpur",
    type: "clinic",
    customTypeName: null,
    demoOrder: 5,
    staff: [
      { id: "staff-meena", name: "Meena", roleKey: "receptionist" },
      { id: "staff-vikas", name: "Vikas", roleKey: "pharmacy_counter" },
    ],
  },
  {
    id: "fit-zone-gym",
    name: "Fit Zone Gym",
    city: "Patna",
    type: "gym",
    customTypeName: null,
    demoOrder: 6,
    staff: [
      { id: "staff-karan", name: "Karan", roleKey: "front_desk" },
      { id: "staff-priya", name: "Priya", roleKey: "trainer" },
    ],
  },
  {
    id: "mobile-repair-centre",
    name: "Mobile Repair Centre",
    city: "Agra",
    type: "custom",
    customTypeName: "Mobile repair",
    demoOrder: 7,
    staff: [
      { id: "staff-amit", name: "Amit", roleKey: "staff" },
      { id: "staff-sunita", name: "Sunita", roleKey: "staff" },
    ],
  },
];

// Demo businesses seeded: shipped types only (R2-5.2).
export function shippedDemoBusinesses(): DemoBusiness[] {
  return DEMO_BUSINESSES.filter((b) => SHIPPED_TYPES.includes(b.type));
}

// The certified staff member of the Hotel demo business (spec OQ-7, R2-5.3).
export const CERTIFIED_DEMO_STAFF = { businessId: "hotel-kesar", staffId: "staff-pooja" };

// Lock key for seeding (different from the migration lock).
export const SEED_LOCK_KEY = 7_465_782_362;

// --- insert helpers ---

export async function insertDemoBusinessRow(sql: Sql, demo: DemoBusiness, at: Date): Promise<void> {
  await sql.query(
    `insert into businesses (id, name, city, type, custom_type_name, plan, is_demo, demo_order, created_at)
     values ($1, $2, $3, $4, $5, null, true, $6, $7)`,
    [demo.id, demo.name, demo.city, demo.type, demo.customTypeName, demo.demoOrder, at],
  );
}

// Staff rows in list order: created_at increases by 1 ms per staff member, so the list order (created_at, then id)
// is the R2-5.3 order.
export async function insertDemoStaff(sql: Sql, demo: DemoBusiness, at: Date): Promise<void> {
  for (const [i, s] of demo.staff.entries()) {
    await sql.query(
      `insert into users (id, business_id, role, name, role_key, phone, email, created_at)
       values ($1, $2, 'staff', $3, $4, null, null, $5)`,
      [s.id, demo.id, s.name, s.roleKey, new Date(at.getTime() + i)],
    );
  }
}

// Inserts situations and their personas in the given order (sort_order 0, 1, ...). Content is stored in the
// R1 shapes as jsonb (AD-R2-1): situation minus id, personas, source, createdAt; persona minus id and difficulty.
export async function insertSituations(sql: Sql, businessId: string, situations: Situation[], at: Date): Promise<void> {
  for (const [order, s] of situations.entries()) {
    const { id, personas, source, createdAt: _createdAt, ...content } = s;
    await sql.query(
      `insert into situations (business_id, id, source, content, sort_order, created_at) values ($1, $2, $3, $4, $5, $6)`,
      [businessId, id, source, JSON.stringify(content), order, at],
    );
    for (const p of personas) {
      const { id: personaId, difficulty, ...personaContent } = p;
      await sql.query(
        `insert into personas (business_id, situation_id, id, difficulty, content) values ($1, $2, $3, $4, $5)`,
        [businessId, id, personaId, difficulty, JSON.stringify(personaContent)],
      );
    }
  }
}

// A new business gets its own copy of its type's starter situations (spec 5.1, R2-5.2).
export async function copyStarterPack(sql: Sql, businessId: string, type: BusinessType, at: Date): Promise<void> {
  await insertSituations(sql, businessId, PACKS[type], at);
}

const SEED_ATTEMPT_DURATION_SEC = 60;

// Pooja's certified set (R2-5.3): one attempt per Hotel starter situation, easy persona, every action done with the
// action's English suggested line, score 100, keyword scoring, not metered. att_seed_pooja_1 started 7 days before the
// seed time at 11:00 IST, ..., att_seed_pooja_7 1 day before, so the certificate date is yesterday in IST (AC-44).
export async function insertCertifiedAttempts(sql: Sql, businessId: string, staffId: string, situations: Situation[], at: Date): Promise<void> {
  const today = istDate(at);
  for (const [i, situation] of situations.entries()) {
    const persona = situation.personas.find((p) => p.difficulty === "easy");
    if (!persona) throw new Error(`seed situation ${situation.id} has no easy persona`);
    const turns: Turn[] = situation.actions.map((a, j) => ({
      id: `t${j + 1}`,
      speaker: "staff",
      text: a.suggestedLine.en,
      textDeva: null,
      status: "ok",
      kind: "staff",
      atMs: j * 10_000,
      durationMs: 5_000,
      confidence: null,
      sttSource: "browser",
      replySource: null,
      ttsSource: null,
    }));
    const result: Result = {
      actions: situation.actions.map((a, j) => ({ actionId: a.id, done: true, turnId: `t${j + 1}`, line: a.suggestedLine.en })),
      banned: [],
      score: 100,
      passed: true,
    };
    const feedback = { text: buildFeedback(result, situation, "en").text, lang: "en" };
    const startedAt = istTime(addIstDays(today, -(situations.length - i)), 11);
    const endedAt = new Date(startedAt.getTime() + SEED_ATTEMPT_DURATION_SEC * 1000);
    await sql.query(
      `insert into attempts (id, business_id, staff_id, situation_id, persona_id, lang, customer_lang, mode, started_at,
         ended_at, duration_sec, end_reason, push_to_talk_used, turns, result, score, passed, feedback, scoring_source,
         metered, minutes, created_at)
       values ($1, $2, $3, $4, $5, 'en', null, 'demo', $6, $7, $8, 'guest_closed', false, $9, $10, 100, true, $11,
         'keyword', false, 0, $12)`,
      [
        `att_seed_pooja_${i + 1}`,
        businessId,
        staffId,
        situation.id,
        persona.id,
        startedAt,
        endedAt,
        SEED_ATTEMPT_DURATION_SEC,
        JSON.stringify(turns),
        JSON.stringify(result),
        JSON.stringify(feedback),
        at,
      ],
    );
  }
}

// Everything of a demo business except its businesses row: staff, starter situations and personas, and (Hotel only)
// the certified attempts. Used by the seed and by the nightly reset.
export async function insertDemoContent(sql: Sql, demo: DemoBusiness, at: Date): Promise<void> {
  await insertDemoStaff(sql, demo, at);
  const pack = PACKS[demo.type];
  await insertSituations(sql, demo.id, pack, at);
  if (demo.id === CERTIFIED_DEMO_STAFF.businessId) {
    await insertCertifiedAttempts(sql, demo.id, CERTIFIED_DEMO_STAFF.staffId, pack, at);
  }
}

// For every shipped demo business that does not exist: insert it with its content. Existing rows are never touched
// (R2-5.2, AC-1, AC-2). One transaction with an advisory lock, so parallel starts cannot seed twice.
export async function seedDemoIfMissing(sql: Sql, at: Date = now()): Promise<string[]> {
  // OQ-66: when every shipped demo business is already there, skip the transaction and the advisory lock.
  const present = new Set((await sql.query<{ id: string }>("select id from businesses where is_demo")).map((r) => r.id));
  if (shippedDemoBusinesses().every((d) => present.has(d.id))) return [];
  const seeded = await sql.tx(async (tx) => {
    await tx.query("select pg_advisory_xact_lock($1)", [SEED_LOCK_KEY]);
    const rows = await tx.query<{ id: string }>("select id from businesses where is_demo");
    const have = new Set(rows.map((r) => r.id));
    const added: string[] = [];
    for (const demo of shippedDemoBusinesses()) {
      if (have.has(demo.id)) continue;
      await insertDemoBusinessRow(tx, demo, at);
      await insertDemoContent(tx, demo, at);
      added.push(demo.id);
    }
    return added;
  });
  if (seeded.length > 0) log("info", "demo_seeded", { businesses: seeded });
  return seeded;
}
