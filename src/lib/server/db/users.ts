import "server-only";
import type { RoleKey, User } from "../../types";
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
export async function getOwnerPinState(businessId: string, sql?: Sql): Promise<OwnerPinState | null> {
  const db = sql ?? (await getSql());
  const rows = await db.query<UserRow>("select * from users where business_id = $1 and role = 'owner'", [businessId]);
  const r = rows[0];
  if (!r || r.pin_hash === null) return null;
  return { userId: r.id, pinHash: r.pin_hash, failedCount: r.pin_failed_count, lockedUntil: r.pin_locked_until };
}
