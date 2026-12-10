import "server-only";
import type { Sql } from "../db/client";
import { insertDemoContent, shippedDemoBusinesses } from "../db/seed";

// Nightly demo reset (spec 5.2, AC-32, architecture R2-5.2, assumptions.md D-8). One transaction per demo business:
// delete its attempts, personas, situations and staff (owner-made demo situations included, IR2-9), then insert the
// seed again through the db/seed.ts helpers only, so the seed and the reset cannot drift. The businesses rows and
// usage_ledger are not touched: ledger rows keep their minutes and their attempt_id becomes null (FK on delete set
// null), so demo minute usage survives the reset (spec OQ-15).
export async function resetDemo(now: Date, sql: Sql): Promise<Record<string, number>> {
  let businesses = 0;
  for (const demo of shippedDemoBusinesses()) {
    await sql.tx(async (tx) => {
      await tx.query("delete from attempts where business_id = $1", [demo.id]);
      await tx.query("delete from personas where business_id = $1", [demo.id]);
      await tx.query("delete from situations where business_id = $1", [demo.id]);
      await tx.query("delete from users where business_id = $1", [demo.id]);
      await insertDemoContent(tx, demo, now);
    });
    businesses += 1;
  }
  return { businesses };
}
