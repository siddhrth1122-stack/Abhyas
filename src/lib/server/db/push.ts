import "server-only";
import type { Lang } from "../../types";
import { getSql, type Sql } from "./client";

// push_subscriptions and the reminder query (spec 5.7, architecture R2-2, R2-11). "now" always comes from the caller
// (AD-R2-17); SQL now() is never used.

export type NewSubscription = { endpoint: string; p256dh: string; auth: string; lang: Lang };

// Upsert by endpoint: a browser endpoint belongs to the last signed-in staff member who allowed reminders on it.
export async function upsertSubscription(businessId: string, userId: string, sub: NewSubscription, now: Date, sql?: Sql): Promise<void> {
  const db = sql ?? (await getSql());
  await db.query(
    `insert into push_subscriptions (business_id, user_id, endpoint, p256dh, auth, lang, created_at)
     values ($1, $2, $3, $4, $5, $6, $7)
     on conflict (endpoint) do update
       set business_id = excluded.business_id, user_id = excluded.user_id, p256dh = excluded.p256dh,
           auth = excluded.auth, lang = excluded.lang, created_at = excluded.created_at`,
    [businessId, userId, sub.endpoint, sub.p256dh, sub.auth, sub.lang, now],
  );
}

// Deletes the caller's own subscription with this endpoint (scoped by business and user, S-3).
export async function deleteOwnSubscription(businessId: string, userId: string, endpoint: string, sql?: Sql): Promise<void> {
  const db = sql ?? (await getSql());
  await db.query("delete from push_subscriptions where business_id = $1 and user_id = $2 and endpoint = $3", [
    businessId,
    userId,
    endpoint,
  ]);
}

export type DueSubscription = {
  id: string;
  userId: string;
  name: string;
  endpoint: string;
  p256dh: string | null;
  auth: string | null;
  lang: Lang;
};

// Subscriptions of active staff with no attempt created after `cutoff` and no reminder after `cutoff`
// (last_reminded_at null or at or before it), ordered by staff member.
export async function dueSubscriptions(cutoff: Date, sql: Sql): Promise<DueSubscription[]> {
  const rows = await sql.query<{
    id: string;
    user_id: string;
    name: string | null;
    endpoint: string;
    p256dh: string | null;
    auth: string | null;
    lang: Lang;
  }>(
    `select p.id::text as id, u.id as user_id, u.name, p.endpoint, p.p256dh, p.auth, p.lang
     from users u
     join push_subscriptions p on p.business_id = u.business_id and p.user_id = u.id
     where u.role = 'staff' and u.removed_at is null
       and (u.last_reminded_at is null or u.last_reminded_at <= $1)
       and not exists (
         select 1 from attempts a where a.business_id = u.business_id and a.staff_id = u.id and a.created_at > $1
       )
     order by u.id, p.id`,
    [cutoff],
  );
  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    name: r.name ?? "",
    endpoint: r.endpoint,
    p256dh: r.p256dh,
    auth: r.auth,
    lang: r.lang,
  }));
}

export async function deleteSubscriptionById(id: string, sql: Sql): Promise<void> {
  await sql.query("delete from push_subscriptions where id = $1::bigint", [id]);
}

export async function markReminded(userIds: string[], now: Date, sql: Sql): Promise<void> {
  if (userIds.length === 0) return;
  await sql.query("update users set last_reminded_at = $2 where id = any($1::text[])", [userIds, now]);
}
