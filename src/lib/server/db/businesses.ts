import "server-only";
import { randomBytes } from "node:crypto";
import { ROLES_BY_TYPE, SHIPPED_TYPES, TYPE_LABELS } from "../../businessTypes";
import type { Business, BusinessType, PlanKey, User } from "../../types";
import { getSql, type Sql } from "./client";
import { copyStarterPack } from "./seed";
import { mapUser, type UserRow } from "./users";

// Businesses (architecture R2-6): get, demo list, signup create. Plan change and delete are added by WP-D.

export type BusinessRow = {
  id: string;
  name: string;
  city: string | null;
  type: BusinessType;
  custom_type_name: string | null;
  plan: PlanKey | null;
  is_demo: boolean;
  is_trial: boolean;
  demo_order: number | null;
  created_at: Date;
};

export function mapBusiness(r: BusinessRow): Business {
  return {
    id: r.id,
    name: r.name,
    city: r.city,
    type: r.type,
    customTypeName: r.custom_type_name,
    plan: r.plan,
    isDemo: r.is_demo,
    isTrial: r.is_trial,
    demoOrder: r.demo_order,
    createdAt: r.created_at.toISOString(),
  };
}

export async function getBusiness(businessId: string, sql?: Sql): Promise<Business | null> {
  const db = sql ?? (await getSql());
  const rows = await db.query<BusinessRow>("select * from businesses where id = $1", [businessId]);
  return rows[0] ? mapBusiness(rows[0]) : null;
}

// Demo businesses of shipped types, in demo_order (A1 cards, GET /api/demo-businesses).
export async function listDemoBusinesses(sql?: Sql): Promise<Business[]> {
  const db = sql ?? (await getSql());
  const rows = await db.query<BusinessRow>(
    "select * from businesses where is_demo and type = any($1::text[]) order by demo_order, id",
    [SHIPPED_TYPES],
  );
  return rows.map(mapBusiness);
}

export type NewBusinessWithOwner = {
  name: string;
  type: BusinessType;
  customTypeName: string | null;
  plan: PlanKey;
  phone: string;
  email: string;
  pinHash: string;
  noticeVersion: string;
  consentedAt: Date;
};

// Signup (architecture R2-7.3, AD-R2-11): business, owner, consent row and the starter copy. Run it with the
// transaction-bound Sql of the signup transaction (the caller adds the session and deletes the ticket in the same
// transaction). The phone is checked again here (AC-11): an active user with the phone gives "phone_in_use" and
// nothing is created.
export async function createBusinessWithOwner(
  tx: Sql,
  input: NewBusinessWithOwner,
  at: Date,
): Promise<{ business: Business; user: User } | { error: "phone_in_use" }> {
  const used = await tx.query<{ n: number }>(
    "select count(*)::int as n from users where phone = $1 and removed_at is null",
    [input.phone],
  );
  if (used[0].n > 0) return { error: "phone_in_use" };
  const businessId = `biz_${randomBytes(8).toString("hex")}`;
  const userId = `usr_${randomBytes(8).toString("hex")}`;
  const [b] = await tx.query<BusinessRow>(
    `insert into businesses (id, name, city, type, custom_type_name, plan, is_demo, demo_order, created_at)
     values ($1, $2, null, $3, $4, $5, false, null, $6) returning *`,
    [businessId, input.name, input.type, input.customTypeName, input.plan, at],
  );
  const [u] = await tx.query<UserRow>(
    `insert into users (id, business_id, role, name, role_key, phone, email, pin_hash, created_at)
     values ($1, $2, 'owner', null, null, $3, $4, $5, $6) returning *`,
    [userId, businessId, input.phone, input.email, input.pinHash, at],
  );
  await tx.query("insert into consents (user_id, notice_version, consented_at) values ($1, $2, $3)", [
    userId,
    input.noticeVersion,
    input.consentedAt,
  ]);
  await copyStarterPack(tx, businessId, input.type, at);
  return { business: mapBusiness(b), user: mapUser(u) };
}

// Trial business (spec OQ-56): business (plan growth, is_trial), owner with a random unused phone starting with 6,
// a non-deliverable email and Staff mode PIN hash `pinHash` (PIN 1234), the owner's consent, the starter pack and two
// consented staff. Run it inside the caller's transaction; the caller adds the session.
export async function createTrialBusiness(
  tx: Sql,
  input: { type: BusinessType; pinHash: string; noticeVersion: string },
  at: Date,
): Promise<{ business: Business; user: User }> {
  let phone = "";
  for (let i = 0; i < 5 && phone === ""; i++) {
    const candidate = `6${String(randomBytes(4).readUInt32BE(0) % 1_000_000_000).padStart(9, "0")}`;
    const used = await tx.query<{ n: number }>("select count(*)::int as n from users where phone = $1 and removed_at is null", [candidate]);
    if (used[0].n === 0) phone = candidate;
  }
  if (phone === "") throw new Error("no free trial phone");
  const businessId = `biz_${randomBytes(8).toString("hex")}`;
  const userId = `usr_${randomBytes(8).toString("hex")}`;
  const customTypeName = input.type === "custom" ? "Trial business" : null;
  const [b] = await tx.query<BusinessRow>(
    `insert into businesses (id, name, city, type, custom_type_name, plan, is_demo, is_trial, demo_order, created_at)
     values ($1, $2, null, $3, $4, 'growth', false, true, null, $5) returning *`,
    [businessId, `Trial ${TYPE_LABELS[input.type].en}`, input.type, customTypeName, at],
  );
  const [u] = await tx.query<UserRow>(
    `insert into users (id, business_id, role, name, role_key, phone, email, pin_hash, created_at)
     values ($1, $2, 'owner', null, null, $3, $4, $5, $6) returning *`,
    [userId, businessId, phone, `trial-${randomBytes(6).toString("hex")}@trial.abhyaas.invalid`, input.pinHash, at],
  );
  await tx.query("insert into consents (user_id, notice_version, consented_at) values ($1, $2, $3)", [userId, input.noticeVersion, at]);
  await copyStarterPack(tx, businessId, input.type, at);
  for (const [i, name] of ["Asha", "Ravi"].entries()) {
    const staffId = `usr_${randomBytes(8).toString("hex")}`;
    await tx.query(
      `insert into users (id, business_id, role, name, role_key, phone, email, created_at)
       values ($1, $2, 'staff', $3, $4, null, null, $5)`,
      [staffId, businessId, name, ROLES_BY_TYPE[input.type][0], new Date(at.getTime() + i + 1)],
    );
    await tx.query("insert into consents (user_id, notice_version, consented_at) values ($1, $2, $3)", [staffId, input.noticeVersion, at]);
  }
  return { business: mapBusiness(b), user: mapUser(u) };
}

// Plan change (spec 5.5, AC-33; WP-D). Only for non-demo businesses (demo businesses have no plan); returns the
// updated business, or null when there is no such non-demo business.
export async function changePlan(businessId: string, plan: PlanKey, sql?: Sql): Promise<Business | null> {
  const db = sql ?? (await getSql());
  const rows = await db.query<BusinessRow>(
    "update businesses set plan = $2 where id = $1 and not is_demo returning *",
    [businessId, plan],
  );
  return rows[0] ? mapBusiness(rows[0]) : null;
}

// Business deletion (spec 5.11, AC-22, architecture R2-7.7; WP-D). One transaction: the OTP rows, phone state and
// signup tickets of every phone of the business's users (removed staff included), its `biz:<id>:` rate-limit hits,
// then the business row, whose cascade removes users, consents, sessions, situations, personas, attempts,
// usage_ledger, audit_log and push_subscriptions. Demo businesses are never deleted. Returns false when nothing was
// deleted.
export async function deleteBusiness(businessId: string, sql?: Sql): Promise<boolean> {
  const db = sql ?? (await getSql());
  return db.tx(async (tx) => {
    const found = await tx.query<{ id: string }>("select id from businesses where id = $1 and not is_demo for update", [businessId]);
    if (found.length === 0) return false;
    const phones = (
      await tx.query<{ phone: string }>("select distinct phone from users where business_id = $1 and phone is not null", [businessId])
    ).map((r) => r.phone);
    await tx.query("delete from otp_phone_state where phone = any($1::text[])", [phones]);
    await tx.query("delete from otp_challenges where phone = any($1::text[])", [phones]);
    await tx.query("delete from signup_tickets where phone = any($1::text[])", [phones]);
    // Prefix compare, not LIKE: business ids contain "_", a LIKE wildcard.
    const prefix = `biz:${businessId}:`;
    await tx.query("delete from rate_limit_hits where left(bucket, length($1)) = $1", [prefix]);
    await tx.query("delete from businesses where id = $1", [businessId]);
    return true;
  });
}
