import "server-only";
import { log } from "../log";
import type { Sql } from "./client";
import { migrations } from "./migrations";

// Migration runner (architecture R2-5.1, AD-R2-6): one transaction guarded by a transaction-level advisory lock
// (Neon's pooled URL runs PgBouncer in transaction mode), applies missing versions in order and records them.

// Fixed lock key for migrations and seeding ("abhyaas" as a number).
export const SCHEMA_LOCK_KEY = 7_465_782_361;

const done = new WeakMap<Sql, Promise<void>>();

// OQ-66: one plain query tells whether every migration is already recorded, so a cold start on an up-to-date database
// skips the transaction, the advisory lock and the create-table round trips.
async function upToDate(sql: Sql): Promise<boolean> {
  try {
    const rows = await sql.query<{ version: string }>("select version from schema_migrations");
    const have = new Set(rows.map((r) => r.version));
    return migrations.every((m) => have.has(m.version));
  } catch {
    return false; // the table does not exist yet: run the migrations
  }
}

async function migrate(sql: Sql): Promise<void> {
  if (await upToDate(sql)) return;
  const applied = await sql.tx(async (tx) => {
    await tx.query("select pg_advisory_xact_lock($1)", [SCHEMA_LOCK_KEY]);
    await tx.exec("create table if not exists schema_migrations (version text primary key, applied_at timestamptz not null)");
    const rows = await tx.query<{ version: string }>("select version from schema_migrations");
    const have = new Set(rows.map((r) => r.version));
    const versions: string[] = [];
    for (const m of migrations) {
      if (have.has(m.version)) continue;
      await tx.exec(m.sql);
      await tx.query("insert into schema_migrations (version, applied_at) values ($1, $2)", [m.version, new Date()]);
      versions.push(m.version);
    }
    return versions;
  });
  if (applied.length > 0) log("info", "db_migrated", { versions: applied });
}

// Memoised per Sql (one per process; tests install a new one per file). A failure is not memoised, so the next call
// retries.
export function ensureSchema(sql: Sql): Promise<void> {
  let p = done.get(sql);
  if (!p) {
    p = migrate(sql);
    done.set(sql, p);
    p.catch(() => done.delete(sql));
  }
  return p;
}
