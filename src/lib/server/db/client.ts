import "server-only";
import { Pool, type PoolClient } from "pg";
import { databaseUrl, isVercel } from "../env";
import { ensureSchema } from "./migrate";

// Small SQL interface over `pg` (Docker, Vercel) and PGlite (tests) (architecture R2-6, AD-R2-6, AD-R2-18).
// Counts must be cast `::int` in SQL so both drivers return numbers.

export interface Sql {
  // One statement with $1.. parameters; returns the rows.
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]>;
  // Several statements without parameters (migrations).
  exec(text: string): Promise<void>;
  // Runs fn inside one transaction with a transaction-bound Sql. Nested calls reuse the outer transaction.
  tx<T>(fn: (sql: Sql) => Promise<T>): Promise<T>;
}

// The parts of a PGlite instance (or its transaction object) that are used. Typed structurally so this file does
// not import the dev dependency at runtime.
type PgliteQueryable = {
  query<T>(text: string, params?: unknown[]): Promise<{ rows: T[] }>;
  exec(text: string): Promise<unknown>;
};
export type PgliteLike = PgliteQueryable & {
  transaction<T>(fn: (tx: PgliteQueryable) => Promise<T>): Promise<T>;
};

export function fromPglite(db: PgliteLike): Sql {
  const bound = (q: PgliteQueryable, inTx: boolean): Sql => ({
    async query<T>(text: string, params: unknown[] = []) {
      return (await q.query<T>(text, params)).rows;
    },
    async exec(text: string) {
      await q.exec(text);
    },
    tx<T>(fn: (sql: Sql) => Promise<T>) {
      if (inTx) return fn(bound(q, true));
      return db.transaction((t) => fn(bound(t, true)));
    },
  });
  return bound(db, false);
}

function fromPgClient(client: PoolClient): Sql {
  const sql: Sql = {
    async query<T>(text: string, params: unknown[] = []) {
      return (await client.query(text, params)).rows as T[];
    },
    async exec(text: string) {
      await client.query(text);
    },
    tx: (fn) => fn(sql),
  };
  return sql;
}

export function fromPgPool(pool: Pool): Sql {
  return {
    async query<T>(text: string, params: unknown[] = []) {
      return (await pool.query(text, params)).rows as T[];
    },
    async exec(text: string) {
      await pool.query(text);
    },
    async tx<T>(fn: (sql: Sql) => Promise<T>) {
      const client = await pool.connect();
      try {
        await client.query("begin");
        const out = await fn(fromPgClient(client));
        await client.query("commit");
        return out;
      } catch (err) {
        await client.query("rollback").catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    },
  };
}

type Holder = { __abhyaasSql?: Sql; __abhyaasTestSql?: Sql | null };
const holder = globalThis as Holder;

export class NoDatabaseUrlError extends Error {
  code = "no_database_url";
  constructor() {
    super("DATABASE_URL is not set");
    this.name = "NoDatabaseUrlError";
  }
}

// The Sql in use, without waiting for migrations. One pg Pool per process.
export function rawSql(): Sql {
  if (holder.__abhyaasTestSql) return holder.__abhyaasTestSql;
  if (!holder.__abhyaasSql) {
    const url = databaseUrl();
    if (url === "") throw new NoDatabaseUrlError();
    const vercel = isVercel();
    const pool = new Pool({ connectionString: url, max: vercel ? 3 : 10, idleTimeoutMillis: vercel ? 5_000 : 30_000 });
    pool.on("error", () => undefined); // idle client errors; the next query reports its own error
    holder.__abhyaasSql = fromPgPool(pool);
  }
  return holder.__abhyaasSql;
}

// The Sql for data access: waits until the schema is at the latest version (R2-5.1).
export async function getSql(): Promise<Sql> {
  const sql = rawSql();
  await ensureSchema(sql);
  return sql;
}

// Tests only: installs a Sql (normally PGlite) for every later call; null removes it.
export function setSqlForTests(sql: Sql | null): void {
  holder.__abhyaasTestSql = sql;
}
