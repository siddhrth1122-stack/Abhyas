import type { Sql } from "./client";

// Logical export and import of every app table (architecture AD-R2-14, R2-14.3). No "server-only" import, so
// scripts/restore-backup.ts can use it outside Next.js.

// Every R2-2 table except schema_migrations, in foreign-key order (parents first).
export const BACKUP_TABLES = [
  "businesses",
  "users",
  "consents",
  "sessions",
  "otp_challenges",
  "otp_phone_state",
  "signup_tickets",
  "situations",
  "personas",
  "attempts",
  "usage_ledger",
  "audit_log",
  "push_subscriptions",
  "rate_limit_hits",
  "job_runs",
] as const;

// Tables with a bigserial `id`; their sequences are moved past the restored ids.
const SERIAL_TABLES = ["consents", "otp_challenges", "usage_ledger", "audit_log", "push_subscriptions", "rate_limit_hits"];

export type BackupTables = Record<string, unknown[]>;

export async function latestSchemaVersion(sql: Sql): Promise<string | null> {
  const rows = await sql.query<{ version: string }>("select version from schema_migrations order by version desc limit 1");
  return rows[0]?.version ?? null;
}

// Each row as JSON (to_jsonb), read in one repeatable-read transaction so the tables are consistent with each other.
export async function exportTables(sql: Sql): Promise<BackupTables> {
  return sql.tx(async (tx) => {
    await tx.query("set transaction isolation level repeatable read, read only");
    const out: BackupTables = {};
    for (const t of BACKUP_TABLES) {
      const rows = await tx.query<{ r: unknown }>(`select to_jsonb(t) as r from ${t} t`);
      out[t] = rows.map((row) => row.r);
    }
    return out;
  });
}

export async function countRows(sql: Sql): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const t of BACKUP_TABLES) out[t] = (await sql.query<{ n: number }>(`select count(*)::int as n from ${t}`))[0].n;
  return out;
}

// Inserts the rows in foreign-key order in one transaction (jsonb_populate_recordset keeps each column's type), then
// resets the bigserial sequences.
export async function importTables(sql: Sql, tables: BackupTables): Promise<void> {
  await sql.tx(async (tx) => {
    for (const t of BACKUP_TABLES) {
      const rows = tables[t] ?? [];
      if (rows.length === 0) continue;
      await tx.query(`insert into ${t} select * from jsonb_populate_recordset(null::${t}, $1::jsonb)`, [JSON.stringify(rows)]);
    }
    for (const t of SERIAL_TABLES) {
      await tx.query(`select setval(pg_get_serial_sequence('${t}', 'id'), coalesce(max(id), 0) + 1, false) from ${t}`);
    }
  });
}
