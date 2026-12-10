import "server-only";
import { DEMO_CAP, includedMinutes, istMonth, nextMonthStart, usageFlags } from "../../metering";
import type { PlanKey, Usage } from "../../types";
import { getSql, type Sql } from "./client";

// Usage sum for a pool and month (architecture R2-6, R2-10). The pool is "demo" for every demo business (one shared
// cap, spec 5.5, AC-37), else the business id. Included minutes are read from the current plan, so a plan change
// applies at once (AC-33).
export async function getUsage(businessId: string, isDemo: boolean, plan: PlanKey | null, at: Date, sql?: Sql): Promise<Usage> {
  // R2-4.1: a business that is not a demo always has a plan.
  if (!isDemo && plan === null) throw new Error("business without a plan");
  const db = sql ?? (await getSql());
  const pool = isDemo ? "demo" : businessId;
  const rows = await db.query<{ used: number }>(
    "select coalesce(sum(minutes), 0)::int as used from usage_ledger where pool = $1 and month = $2",
    [pool, istMonth(at)],
  );
  const used = rows[0].used;
  const included = isDemo ? DEMO_CAP : includedMinutes(plan as PlanKey);
  return { used, included, pool: isDemo ? "demo" : "business", ...usageFlags(used, included), nextMonthStart: nextMonthStart(at) };
}

// True when the persona belongs to the situation within the business (S-3). Used by POST /api/calls/start to check
// body ids (R2-8.1: unknown or other-business ids give 400). db/situations.ts (WP-B) did not exist when this was
// written; this check can move there once it does.
export async function personaInBusiness(businessId: string, situationId: string, personaId: string, sql?: Sql): Promise<boolean> {
  const db = sql ?? (await getSql());
  const rows = await db.query<{ ok: boolean }>(
    "select exists (select 1 from personas where business_id = $1 and situation_id = $2 and id = $3) as ok",
    [businessId, situationId, personaId],
  );
  return rows[0].ok;
}
