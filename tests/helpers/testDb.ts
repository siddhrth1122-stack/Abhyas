import { PGlite } from "@electric-sql/pglite";
import { setClockForTests } from "../../src/lib/server/clock";
import { fromPglite, setSqlForTests, type Sql } from "../../src/lib/server/db/client";
import { ensureSchema } from "../../src/lib/server/db/migrate";
import { seedDemoIfMissing } from "../../src/lib/server/db/seed";

// A fresh in-memory PGlite per call (architecture R2-20, AD-R2-18): migrated, seeded (unless seed is false) and
// installed with setSqlForTests, so every data access in the test uses it. No Docker, no network.

export type TestDb = { sql: Sql; pglite: PGlite; close: () => Promise<void> };

export async function createTestDb(opts: { now?: Date; seed?: boolean } = {}): Promise<TestDb> {
  const pglite = new PGlite();
  const sql = fromPglite(pglite);
  await ensureSchema(sql);
  if (opts.seed !== false) await seedDemoIfMissing(sql, opts.now ?? new Date());
  setSqlForTests(sql);
  return {
    sql,
    pglite,
    close: async () => {
      setSqlForTests(null);
      setClockForTests(null);
      await pglite.close();
    },
  };
}

export { setClockForTests };
