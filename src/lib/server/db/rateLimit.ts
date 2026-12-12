import "server-only";
import { getSql, type Sql } from "./client";

// Sliding-window rate-limit hits in Postgres (architecture R2-9.1). Each bucket is locked with a transaction-level
// advisory lock (AD-R2-6) so parallel requests on any server instance count correctly. "now" always comes from the
// caller (AD-R2-17); SQL now() is never used.

export type Bucket = { bucket: string; windowSec: number; limit: number };

function since(now: Date, windowSec: number): Date {
  return new Date(now.getTime() - windowSec * 1000);
}

// Deletes the bucket's hits that left the window and returns the number still inside it (`at > now - window`).
async function countInWindow(sql: Sql, b: Bucket, now: Date): Promise<number> {
  const start = since(now, b.windowSec);
  await sql.query("delete from rate_limit_hits where bucket = $1 and at <= $2", [b.bucket, start]);
  const rows = await sql.query<{ n: number }>(
    "select count(*)::int as n from rate_limit_hits where bucket = $1 and at > $2",
    [b.bucket, start],
  );
  return rows[0].n;
}

async function lock(sql: Sql, bucket: string): Promise<void> {
  await sql.query("select pg_advisory_xact_lock(hashtext($1))", [bucket]);
}

// In one transaction: lock every bucket (in the order given, so callers always lock IP before business), count
// each, and when none is full insert one hit in each. Returns the index of the first full bucket, or -1 when the
// hits were recorded. A refused request records nothing.
export async function consumeAll(buckets: Bucket[], now: Date): Promise<number> {
  const db = await getSql();
  return db.tx(async (sql) => {
    for (const b of buckets) await lock(sql, b.bucket);
    for (let i = 0; i < buckets.length; i++) {
      if ((await countInWindow(sql, buckets[i], now)) >= buckets[i].limit) return i;
    }
    for (const b of buckets) await sql.query("insert into rate_limit_hits (bucket, at) values ($1, $2)", [b.bucket, now]);
    return -1;
  });
}

// In one transaction locked on the bucket: when it is below its limit, insert `n` hits and return true; else record
// nothing and return false. Only hits already in the window are compared with the limit (spec OQ-52).
export async function consumeIfUnder(b: Bucket, n: number, now: Date): Promise<boolean> {
  const db = await getSql();
  return db.tx(async (sql) => {
    await lock(sql, b.bucket);
    if ((await countInWindow(sql, b, now)) >= b.limit) return false;
    for (let i = 0; i < n; i++) await sql.query("insert into rate_limit_hits (bucket, at) values ($1, $2)", [b.bucket, now]);
    return true;
  });
}

// True when the bucket is below its limit. Records nothing.
export async function isUnderLimit(b: Bucket, now: Date): Promise<boolean> {
  const db = await getSql();
  return db.tx(async (sql) => {
    await lock(sql, b.bucket);
    return (await countInWindow(sql, b, now)) < b.limit;
  });
}

// Records one hit in the bucket, with no limit check.
export async function recordHit(bucket: string, now: Date): Promise<void> {
  const db = await getSql();
  await db.query("insert into rate_limit_hits (bucket, at) values ($1, $2)", [bucket, now]);
}
