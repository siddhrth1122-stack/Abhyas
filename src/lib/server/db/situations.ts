import "server-only";
import { randomBytes } from "node:crypto";
import type { Draft, Persona, Situation } from "../../types";
import { getSql, type Sql } from "./client";

// Situations and personas (architecture R2-6, AD-R2-1, AD-R2-2). Every query is scoped by businessId (S-3).
// Content is stored as jsonb in the R1 shapes; routes receive the R1 `Situation` and `Persona` shapes.

type SituationRow = {
  id: string;
  source: "seed" | "owner";
  content: Omit<Situation, "id" | "personas" | "source" | "createdAt">;
  created_at: Date;
};

type PersonaRow = {
  situation_id: string;
  id: string;
  difficulty: Persona["difficulty"];
  content: Omit<Persona, "id" | "difficulty">;
};

const PERSONA_ORDER = "array_position(array['easy', 'medium', 'hard'], difficulty)";

function mapPersona(r: PersonaRow): Persona {
  return { id: r.id, ...r.content, difficulty: r.difficulty };
}

function mapSituation(r: SituationRow, personas: Persona[]): Situation {
  return { id: r.id, ...r.content, personas, source: r.source, createdAt: r.created_at.toISOString() };
}

async function withPersonas(db: Sql, businessId: string, rows: SituationRow[], situationId: string | null): Promise<Situation[]> {
  const personaRows = await db.query<PersonaRow>(
    `select situation_id, id, difficulty, content from personas
     where business_id = $1 and ($2::text is null or situation_id = $2)
     order by situation_id, ${PERSONA_ORDER}`,
    [businessId, situationId],
  );
  const bySituation = new Map<string, Persona[]>();
  for (const p of personaRows) {
    const list = bySituation.get(p.situation_id) ?? [];
    list.push(mapPersona(p));
    bySituation.set(p.situation_id, list);
  }
  return rows.map((r) => mapSituation(r, bySituation.get(r.id) ?? []));
}

// Every situation of the business in sort order, personas easy, medium, hard (scripts included).
export async function listSituations(businessId: string, sql?: Sql): Promise<Situation[]> {
  const db = sql ?? (await getSql());
  const rows = await db.query<SituationRow>(
    "select id, source, content, created_at from situations where business_id = $1 order by sort_order, id",
    [businessId],
  );
  return withPersonas(db, businessId, rows, null);
}

// One situation of the business with its personas, or null (another business's id is "not found").
export async function getSituation(businessId: string, situationId: string, sql?: Sql): Promise<Situation | null> {
  const db = sql ?? (await getSql());
  const rows = await db.query<SituationRow>(
    "select id, source, content, created_at from situations where business_id = $1 and id = $2",
    [businessId, situationId],
  );
  if (!rows[0]) return null;
  return (await withPersonas(db, businessId, rows, situationId))[0];
}

// Saves an owner Draft with no personas (R1 AD-1, AD-4), after the business's other situations.
export async function createOwnerSituation(businessId: string, draft: Draft, at: Date, sql?: Sql): Promise<Situation> {
  const db = sql ?? (await getSql());
  const id = `sit-${randomBytes(6).toString("hex")}`;
  const rows = await db.query<SituationRow>(
    `insert into situations (business_id, id, source, content, sort_order, created_at)
     values ($1, $2, 'owner', $3, (select coalesce(max(sort_order), -1) + 1 from situations where business_id = $1), $4)
     returning id, source, content, created_at`,
    [businessId, id, JSON.stringify(draft), at],
  );
  return mapSituation(rows[0], []);
}

export type AddPersonasResult = { status: "ok"; situation: Situation } | { status: "not_found" } | { status: "bad_request" };

// Adds the kept personas once, only to an owner situation that has none yet (R1 AD-3). One transaction; the
// situation row is locked so two requests cannot both add.
export async function addPersonas(businessId: string, situationId: string, personas: Persona[], sql?: Sql): Promise<AddPersonasResult> {
  const db = sql ?? (await getSql());
  return db.tx(async (tx) => {
    const rows = await tx.query<SituationRow>(
      "select id, source, content, created_at from situations where business_id = $1 and id = $2 for update",
      [businessId, situationId],
    );
    const row = rows[0];
    if (!row) return { status: "not_found" as const };
    const have = await tx.query<{ n: number }>(
      "select count(*)::int as n from personas where business_id = $1 and situation_id = $2",
      [businessId, situationId],
    );
    if (row.source !== "owner" || have[0].n > 0) return { status: "bad_request" as const };
    for (const p of personas) {
      const { id, difficulty, ...content } = p;
      await tx.query("insert into personas (business_id, situation_id, id, difficulty, content) values ($1, $2, $3, $4, $5)", [
        businessId,
        situationId,
        id,
        difficulty,
        JSON.stringify(content),
      ]);
    }
    return { status: "ok" as const, situation: (await withPersonas(tx, businessId, [row], situationId))[0] };
  });
}
