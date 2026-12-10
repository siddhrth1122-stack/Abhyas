import "server-only";
import { randomBytes } from "node:crypto";
import type { RoleKey, User } from "../../types";
import { writeAudit } from "./audit";
import { getSql, type Sql } from "./client";

// Users (architecture R2-6), read functions. Staff add and remove are added by WP-D; PIN-state writes are in
// db/auth.ts (assumptions.md D-3). Every business-data query is scoped by businessId (S-3).

export type UserRow = {
  id: string;
  business_id: string;
  role: "owner" | "staff";
  name: string | null;
  role_key: RoleKey | null;
  phone: string | null;
  email: string | null;
  pin_hash: string | null;
  pin_failed_count: number;
  pin_locked_until: Date | null;
  last_reminded_at: Date | null;
  removed_at: Date | null;
  created_at: Date;
};

export function mapUser(r: UserRow): User {
  return {
    id: r.id,
    businessId: r.business_id,
    role: r.role,
    name: r.name,
    roleKey: r.role_key,
    phone: r.phone,
    email: r.email,
    removedAt: r.removed_at ? r.removed_at.toISOString() : null,
    createdAt: r.created_at.toISOString(),
  };
}

export type StaffListItem = User & { consented: boolean };

// Staff of a business in list order (created_at, then id). Active only unless includeRemoved.
export async function listStaff(businessId: string, opts: { includeRemoved?: boolean } = {}, sql?: Sql): Promise<StaffListItem[]> {
  const db = sql ?? (await getSql());
  const rows = await db.query<UserRow & { consented: boolean }>(
    `select u.*, exists (select 1 from consents c where c.user_id = u.id) as consented
     from users u
     where u.business_id = $1 and u.role = 'staff' and ($2::boolean or u.removed_at is null)
     order by u.created_at, u.id`,
    [businessId, opts.includeRemoved === true],
  );
  return rows.map((r) => ({ ...mapUser(r), consented: r.consented }));
}

// A user of the business by id (owner or staff, removed included), or null.
export async function getUser(businessId: string, userId: string, sql?: Sql): Promise<User | null> {
  const db = sql ?? (await getSql());
  const rows = await db.query<UserRow>("select * from users where business_id = $1 and id = $2", [businessId, userId]);
  return rows[0] ? mapUser(rows[0]) : null;
}

// An active (not removed) staff member of the business, or null.
export async function getActiveStaff(businessId: string, staffId: string, sql?: Sql): Promise<User | null> {
  const db = sql ?? (await getSql());
  const rows = await db.query<UserRow>(
    "select * from users where business_id = $1 and id = $2 and role = 'staff' and removed_at is null",
    [businessId, staffId],
  );
  return rows[0] ? mapUser(rows[0]) : null;
}

// The active user with this phone (one number, one business, spec 5.3), or null.
export async function findActiveUserByPhone(phone: string, sql?: Sql): Promise<User | null> {
  const db = sql ?? (await getSql());
  const rows = await db.query<UserRow>("select * from users where phone = $1 and removed_at is null", [phone]);
  return rows[0] ? mapUser(rows[0]) : null;
}

export async function hasConsent(userId: string, sql?: Sql): Promise<boolean> {
  const db = sql ?? (await getSql());
  const rows = await db.query<{ ok: boolean }>("select exists (select 1 from consents where user_id = $1) as ok", [userId]);
  return rows[0].ok;
}

export type OwnerPinState = { userId: string; pinHash: string; failedCount: number; lockedUntil: Date | null };

// The owner's PIN hash and lock state (architecture R2-7.5), or null for a business with no owner (demo).
// `forUpdate` locks the owner row; use it with a transaction-bound Sql (review B-2).
export async function getOwnerPinState(businessId: string, sql?: Sql, forUpdate = false): Promise<OwnerPinState | null> {
  const db = sql ?? (await getSql());
  const rows = await db.query<UserRow>(
    `select * from users where business_id = $1 and role = 'owner'${forUpdate ? " for update" : ""}`,
    [businessId],
  );
  const r = rows[0];
  if (!r || r.pin_hash === null) return null;
  return { userId: r.id, pinHash: r.pin_hash, failedCount: r.pin_failed_count, lockedUntil: r.pin_locked_until };
}

export type NewStaff = { name: string; phone: string; email: string | null; roleKey: RoleKey };

// Staff add (spec 5.4, architecture R2-8.3, WP-D): inserts the staff user and the `staff_add` audit row in one
// transaction. A phone held by any active user (owner or staff, any business) gives "phone_in_use" and nothing is
// created (AC-11); the unique index users_active_phone catches a concurrent add the same way.
export async function addStaff(
  businessId: string,
  actorUserId: string,
  input: NewStaff,
  at: Date,
  sql?: Sql,
): Promise<{ staff: StaffListItem } | { error: "phone_in_use" }> {
  const db = sql ?? (await getSql());
  try {
    return await db.tx(async (tx) => {
      const used = await tx.query<{ n: number }>(
        "select count(*)::int as n from users where phone = $1 and removed_at is null",
        [input.phone],
      );
      if (used[0].n > 0) return { error: "phone_in_use" as const };
      const id = `usr_${randomBytes(8).toString("hex")}`;
      const [row] = await tx.query<UserRow>(
        `insert into users (id, business_id, role, name, role_key, phone, email, created_at)
         values ($1, $2, 'staff', $3, $4, $5, $6, $7) returning *`,
        [id, businessId, input.name, input.roleKey, input.phone, input.email, at],
      );
      await writeAudit(tx, { businessId, actorUserId, action: "staff_add", staffId: id }, at);
      return { staff: { ...mapUser(row), consented: false } };
    });
  } catch (err) {
    if ((err as { code?: unknown } | null)?.code === "23505") return { error: "phone_in_use" };
    throw err;
  }
}

// Staff remove (spec 5.4, architecture R2-7.1, R2-8.3, AD-R2-4, WP-D): sets removed_at, deletes the staff member's
// sessions and push subscriptions (S-2) and writes the `staff_remove` audit row, in one transaction. Attempts are kept.
// Returns false when the id is not an active staff member of the business (the route gives 404).
export async function removeStaff(businessId: string, actorUserId: string, staffId: string, at: Date, sql?: Sql): Promise<boolean> {
  const db = sql ?? (await getSql());
  return db.tx(async (tx) => {
    const rows = await tx.query<{ id: string }>(
      `update users set removed_at = $3
       where business_id = $1 and id = $2 and role = 'staff' and removed_at is null returning id`,
      [businessId, staffId, at],
    );
    if (rows.length === 0) return false;
    await tx.query("delete from sessions where business_id = $1 and user_id = $2", [businessId, staffId]);
    await tx.query("delete from push_subscriptions where business_id = $1 and user_id = $2", [businessId, staffId]);
    await writeAudit(tx, { businessId, actorUserId, action: "staff_remove", staffId }, at);
    return true;
  });
}
