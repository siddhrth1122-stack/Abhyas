import "server-only";
import { certificateStatus, type CertificateStatus } from "../../certificate";
import type { BusinessType, Text3 } from "../../types";
import { getSql, type Sql } from "./client";
import { listStaff } from "./users";

// Progress and certificate queries (architecture R2-6, assumptions.md D-4). Every query is scoped by businessId (S-3).

export type ProgressStaff = {
  staffId: string;
  name: string;
  weeks: string[]; // Monday of each IST week with attempts, oldest first
  rows: { situationId: string; title: Text3; best: Record<string, number> }[];
};

// Active staff (one, or all in list order) with the best score per situation and IST week (spec 5.7, OQ-18). A week
// is Monday 00:00 to Sunday 24:00 IST of the attempt's startedAt. Rows are only situations with attempts.
export async function getProgress(businessId: string, staffId: string | null, sql?: Sql): Promise<ProgressStaff[]> {
  const db = sql ?? (await getSql());
  const staff = (await listStaff(businessId, {}, db)).filter((s) => staffId === null || s.id === staffId);
  if (staff.length === 0) return [];
  const rows = await db.query<{ staff_id: string; situation_id: string; title: Text3; week: string; best: number }>(
    `select a.staff_id, a.situation_id, s.content -> 'title' as title,
            to_char(date_trunc('week', a.started_at at time zone 'Asia/Kolkata'), 'YYYY-MM-DD') as week,
            max(a.score)::int as best
     from attempts a
     join situations s on s.business_id = a.business_id and s.id = a.situation_id
     where a.business_id = $1 and a.staff_id = any($2::text[])
     group by a.staff_id, a.situation_id, s.content, s.sort_order, week
     order by s.sort_order, a.situation_id, week`,
    [businessId, staff.map((s) => s.id)],
  );
  return staff.map((s) => {
    const mine = rows.filter((r) => r.staff_id === s.id);
    const weeks = [...new Set(mine.map((r) => r.week))].sort();
    const bySituation = new Map<string, ProgressStaff["rows"][number]>();
    for (const r of mine) {
      const row = bySituation.get(r.situation_id) ?? { situationId: r.situation_id, title: r.title, best: {} };
      row.best[r.week] = r.best;
      bySituation.set(r.situation_id, row);
    }
    return { staffId: s.id, name: s.name ?? "", weeks, rows: [...bySituation.values()] };
  });
}

export type CertificateData = CertificateStatus & {
  staffName: string;
  businessName: string;
  type: BusinessType;
  customTypeName: string | null;
  situations: { id: string; title: Text3 }[];
};

// Certificate state of one active staff member of the business (AC-42), or null when there is no such staff member.
export async function getCertificate(
  business: { id: string; name: string; type: BusinessType; customTypeName: string | null },
  staffId: string,
  sql?: Sql,
): Promise<CertificateData | null> {
  const db = sql ?? (await getSql());
  const staff = (await listStaff(business.id, {}, db)).find((s) => s.id === staffId);
  if (!staff) return null;
  const starter = await db.query<{ id: string; title: Text3 }>(
    "select id, content -> 'title' as title from situations where business_id = $1 and source = 'seed' order by sort_order, id",
    [business.id],
  );
  const passes = await db.query<{ situation_id: string; started_at: Date }>(
    "select situation_id, started_at from attempts where business_id = $1 and staff_id = $2 and passed order by started_at",
    [business.id, staffId],
  );
  const status = certificateStatus(
    starter.map((s) => s.id),
    passes.map((p) => ({ situationId: p.situation_id, startedAt: p.started_at })),
  );
  return {
    ...status,
    staffName: staff.name ?? "",
    businessName: business.name,
    type: business.type,
    customTypeName: business.customTypeName,
    situations: starter,
  };
}
