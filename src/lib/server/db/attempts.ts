import "server-only";
import { addIstDays, istTime } from "../../time/ist";
import type { Attempt, CustomerLang, RoleKey, Text3 } from "../../types";
import { getSql, type Sql } from "./client";

// Attempts (architecture R2-6): insert (with the usage ledger row), list and dashboard rows. Every query is scoped by
// businessId (S-3). Attempts are append-only (R1 IR-7).

type AttemptRow = {
  id: string;
  staff_id: string;
  situation_id: string;
  persona_id: string;
  lang: Attempt["lang"];
  customer_lang: CustomerLang | null;
  mode: Attempt["mode"];
  started_at: Date;
  ended_at: Date;
  duration_sec: number;
  end_reason: Attempt["endReason"];
  push_to_talk_used: boolean;
  turns: Attempt["turns"];
  result: Attempt["result"];
  feedback: Attempt["feedback"];
  scoring_source: Attempt["scoringSource"];
};

function mapAttempt(r: AttemptRow): Attempt {
  return {
    id: r.id,
    staffId: r.staff_id,
    situationId: r.situation_id,
    personaId: r.persona_id,
    lang: r.lang,
    mode: r.mode,
    startedAt: r.started_at.toISOString(),
    endedAt: r.ended_at.toISOString(),
    durationSec: r.duration_sec,
    endReason: r.end_reason,
    pushToTalkUsed: r.push_to_talk_used,
    turns: r.turns,
    result: r.result,
    feedback: r.feedback,
    scoringSource: r.scoring_source,
    customerLang: r.customer_lang,
  };
}

// Minute metering of one attempt (architecture R2-10): `minutes` is 0 when not metered. When minutes > 0 one ledger
// row is written for `pool` and `month` (IST month of the server save time, AD-R2-9).
export type AttemptMetering = { metered: boolean; minutes: number; pool: string; month: string };

// Inserts the attempt and its ledger row in one transaction. `durationSec` is stored rounded.
export async function insertAttempt(businessId: string, a: Attempt, meter: AttemptMetering, at: Date, sql?: Sql): Promise<void> {
  const db = sql ?? (await getSql());
  await db.tx(async (tx) => {
    await tx.query(
      `insert into attempts (id, business_id, staff_id, situation_id, persona_id, lang, customer_lang, mode, started_at,
         ended_at, duration_sec, end_reason, push_to_talk_used, turns, result, score, passed, feedback, scoring_source,
         metered, minutes, created_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22)`,
      [
        a.id,
        businessId,
        a.staffId,
        a.situationId,
        a.personaId,
        a.lang,
        a.customerLang ?? null,
        a.mode,
        a.startedAt,
        a.endedAt,
        Math.round(a.durationSec),
        a.endReason,
        a.pushToTalkUsed,
        JSON.stringify(a.turns),
        JSON.stringify(a.result),
        a.result.score,
        a.result.passed,
        JSON.stringify(a.feedback),
        a.scoringSource,
        meter.metered,
        meter.minutes,
        at,
      ],
    );
    if (meter.minutes > 0) {
      await tx.query(
        "insert into usage_ledger (pool, business_id, attempt_id, month, minutes, created_at) values ($1, $2, $3, $4, $5, $6)",
        [meter.pool, businessId, a.id, meter.month, meter.minutes, at],
      );
    }
  });
}

// Newest first (R1 AD-8: the reverse of the saved order). Filters match exactly; unknown values give [].
export async function listAttempts(
  businessId: string,
  filters: { staffId?: string; situationId?: string },
  sql?: Sql,
): Promise<Attempt[]> {
  const db = sql ?? (await getSql());
  const rows = await db.query<AttemptRow>(
    `select * from attempts
     where business_id = $1 and ($2::text is null or staff_id = $2) and ($3::text is null or situation_id = $3)
     order by created_at desc, id desc`,
    [businessId, filters.staffId ?? null, filters.situationId ?? null],
  );
  return rows.map(mapAttempt);
}

export type DashboardFilters = { staffId?: string; situationId?: string; from?: string; to?: string };

export type DashboardRow = {
  staffId: string;
  staffName: string;
  situationId: string;
  situationTitle: Text3;
  bestScore: number;
  passed: boolean;
  attempts: number;
  removed: boolean;
};

// One row per staff member (removed staff included) and situation with at least one attempt matching the filters
// (architecture R2-8.2; dates are IST days, inclusive, on startedAt). Order: staff in list order, then situations in
// sort order (R1 AD-11).
export async function dashboardRows(businessId: string, f: DashboardFilters, sql?: Sql): Promise<DashboardRow[]> {
  const db = sql ?? (await getSql());
  const from = f.from ? istTime(f.from, 0) : null;
  const toExclusive = f.to ? istTime(addIstDays(f.to, 1), 0) : null;
  const rows = await db.query<{
    staff_id: string;
    staff_name: string;
    removed: boolean;
    situation_id: string;
    title: Text3;
    best: number;
    passed: boolean;
    n: number;
  }>(
    `select a.staff_id, u.name as staff_name, (u.removed_at is not null) as removed, a.situation_id,
            s.content -> 'title' as title, max(a.score)::int as best, bool_or(a.passed) as passed, count(*)::int as n
     from attempts a
     join users u on u.business_id = a.business_id and u.id = a.staff_id
     join situations s on s.business_id = a.business_id and s.id = a.situation_id
     where a.business_id = $1
       and ($2::text is null or a.staff_id = $2)
       and ($3::text is null or a.situation_id = $3)
       and ($4::timestamptz is null or a.started_at >= $4)
       and ($5::timestamptz is null or a.started_at < $5)
     group by a.staff_id, u.name, u.removed_at, u.created_at, a.situation_id, s.content, s.sort_order
     order by u.created_at, a.staff_id, s.sort_order, a.situation_id`,
    [businessId, f.staffId ?? null, f.situationId ?? null, from, toExclusive],
  );
  return rows.map((r) => ({
    staffId: r.staff_id,
    staffName: r.staff_name,
    situationId: r.situation_id,
    situationTitle: r.title,
    bestScore: r.best,
    passed: r.passed,
    attempts: r.n,
    removed: r.removed,
  }));
}

export type DashboardStaff = { id: string; name: string; roleKey: RoleKey; phone: string | null; lastPracticeAt: string | null };

// Active staff in list order with the startedAt of their newest attempt (or null). Ignores the dashboard filters
// (design.md R2-6, AC-48).
export async function dashboardStaff(businessId: string, sql?: Sql): Promise<DashboardStaff[]> {
  const db = sql ?? (await getSql());
  const rows = await db.query<{ id: string; name: string; role_key: RoleKey; phone: string | null; last: Date | null }>(
    `select u.id, u.name, u.role_key, u.phone,
            (select max(a.started_at) from attempts a where a.business_id = u.business_id and a.staff_id = u.id) as last
     from users u
     where u.business_id = $1 and u.role = 'staff' and u.removed_at is null
     order by u.created_at, u.id`,
    [businessId],
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    roleKey: r.role_key,
    phone: r.phone,
    lastPracticeAt: r.last ? r.last.toISOString() : null,
  }));
}

// WP-K: one CSV row per attempt of the business with startedAt in the IST date range (inclusive days), removed staff
// included, ordered by startedAt (architecture R2-8.3, AC-49). `situation` is the English title.
export type CsvAttemptRow = {
  staff: string;
  situation: string;
  persona: string;
  score: number;
  pass: boolean;
  startedAt: string;
  durationSec: number;
};

export async function csvRows(businessId: string, from: string, to: string, sql?: Sql): Promise<CsvAttemptRow[]> {
  const db = sql ?? (await getSql());
  const rows = await db.query<{
    staff: string;
    situation: string;
    persona: string;
    score: number;
    passed: boolean;
    started_at: Date;
    duration_sec: number;
  }>(
    `select u.name as staff, s.content -> 'title' ->> 'en' as situation, p.content ->> 'name' as persona,
            a.score, a.passed, a.started_at, a.duration_sec
     from attempts a
     join users u on u.business_id = a.business_id and u.id = a.staff_id
     join situations s on s.business_id = a.business_id and s.id = a.situation_id
     join personas p on p.business_id = a.business_id and p.situation_id = a.situation_id and p.id = a.persona_id
     where a.business_id = $1 and a.started_at >= $2 and a.started_at < $3
     order by a.started_at, a.id`,
    [businessId, istTime(from, 0), istTime(addIstDays(to, 1), 0)],
  );
  return rows.map((r) => ({
    staff: r.staff,
    situation: r.situation,
    persona: r.persona,
    score: r.score,
    pass: r.passed,
    startedAt: r.started_at.toISOString(),
    durationSec: r.duration_sec,
  }));
}
