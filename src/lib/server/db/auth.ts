import "server-only";
import type { Business, User } from "../../types";
import { mapBusiness, type BusinessRow } from "./businesses";
import { getSql, type Sql } from "./client";
import { mapUser, type UserRow } from "./users";

// Sessions, OTP, phone state, signup tickets, consents and owner PIN-state writes (architecture R2-6). WP-A writes the
// session lookup only; WP-C adds the rest.

export type SessionLookup = {
  tokenHash: string;
  staffMode: boolean;
  expiresAt: Date;
  user: User;
  business: Business;
};

// A valid session (R2-7.1): the row exists, expires_at is after now, the user is not removed and the business exists.
export async function findSession(tokenHash: string, at: Date, sql?: Sql): Promise<SessionLookup | null> {
  const db = sql ?? (await getSql());
  const sessions = await db.query<{ token_hash: string; user_id: string; business_id: string; staff_mode: boolean; expires_at: Date }>(
    "select token_hash, user_id, business_id, staff_mode, expires_at from sessions where token_hash = $1 and expires_at > $2",
    [tokenHash, at],
  );
  const s = sessions[0];
  if (!s) return null;
  const users = await db.query<UserRow>(
    "select * from users where business_id = $1 and id = $2 and removed_at is null",
    [s.business_id, s.user_id],
  );
  const businesses = await db.query<BusinessRow>("select * from businesses where id = $1", [s.business_id]);
  if (!users[0] || !businesses[0]) return null;
  return {
    tokenHash: s.token_hash,
    staffMode: s.staff_mode,
    expiresAt: s.expires_at,
    user: mapUser(users[0]),
    business: mapBusiness(businesses[0]),
  };
}

// ---- WP-C: sessions, OTP challenges, phone state, signup tickets, consents, owner email and PIN-state writes ----

const SESSION_MS = 30 * 24 * 3600_000; // spec 5.3: 30 days, fixed from creation (R2-7.4)

export async function createSession(
  input: { tokenHash: string; userId: string; businessId: string },
  at: Date,
  sql?: Sql,
): Promise<void> {
  const db = sql ?? (await getSql());
  await db.query(
    `insert into sessions (token_hash, user_id, business_id, staff_mode, created_at, expires_at)
     values ($1, $2, $3, false, $4, $5)`,
    [input.tokenHash, input.userId, input.businessId, at, new Date(at.getTime() + SESSION_MS)],
  );
}

export async function deleteSession(tokenHash: string, sql?: Sql): Promise<void> {
  const db = sql ?? (await getSql());
  await db.query("delete from sessions where token_hash = $1", [tokenHash]);
}

export async function setSessionStaffMode(tokenHash: string, staffMode: boolean, sql?: Sql): Promise<void> {
  const db = sql ?? (await getSql());
  await db.query("update sessions set staff_mode = $2 where token_hash = $1", [tokenHash, staffMode]);
}

export type OtpPurpose = "signup" | "login" | "email_change";

export type OtpChallenge = {
  id: number;
  phone: string;
  purpose: OtpPurpose;
  targetEmail: string | null;
  userId: string | null;
  noticeVersion: string | null;
  consentedAt: Date | null;
  codeHash: string | null;
  createdAt: Date;
  expiresAt: Date;
};

type ChallengeRow = {
  id: string | number;
  phone: string;
  purpose: OtpPurpose;
  target_email: string | null;
  user_id: string | null;
  notice_version: string | null;
  consented_at: Date | null;
  code_hash: string | null;
  created_at: Date;
  expires_at: Date;
};

function mapChallenge(r: ChallengeRow): OtpChallenge {
  return {
    id: Number(r.id),
    phone: r.phone,
    purpose: r.purpose,
    targetEmail: r.target_email,
    userId: r.user_id,
    noticeVersion: r.notice_version,
    consentedAt: r.consented_at,
    codeHash: r.code_hash,
    createdAt: r.created_at,
    expiresAt: r.expires_at,
  };
}

// Rows for the phone created after `since`, any purpose, silent rows included (send limit, R2-7.2).
export async function countChallengesSince(phone: string, since: Date, sql?: Sql): Promise<number> {
  const db = sql ?? (await getSql());
  const rows = await db.query<{ n: number }>(
    "select count(*)::int as n from otp_challenges where phone = $1 and created_at > $2",
    [phone, since],
  );
  return rows[0].n;
}

// Inserts a challenge and marks the earlier unused ones of the same phone and purpose as replaced (R2-7.2).
// codeHash and targetEmail are both null for a silent login row (AD-R2-21).
export async function insertChallenge(
  input: {
    phone: string;
    purpose: OtpPurpose;
    targetEmail: string | null;
    userId: string | null;
    noticeVersion: string | null;
    consentedAt: Date | null;
    codeHash: string | null;
    expiresAt: Date;
  },
  at: Date,
  sql?: Sql,
): Promise<number> {
  const db = sql ?? (await getSql());
  return db.tx(async (tx) => {
    await tx.query(
      "update otp_challenges set replaced_at = $3 where phone = $1 and purpose = $2 and used_at is null and replaced_at is null",
      [input.phone, input.purpose, at],
    );
    const rows = await tx.query<{ id: string | number }>(
      `insert into otp_challenges (phone, purpose, target_email, user_id, notice_version, consented_at, code_hash, created_at, expires_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id`,
      [input.phone, input.purpose, input.targetEmail, input.userId, input.noticeVersion, input.consentedAt, input.codeHash, at, input.expiresAt],
    );
    return Number(rows[0].id);
  });
}

export async function deleteChallenge(id: number, sql?: Sql): Promise<void> {
  const db = sql ?? (await getSql());
  await db.query("delete from otp_challenges where id = $1", [id]);
}

// The newest unused, not replaced challenge for the phone and purpose (expired or not), locked for update.
export async function newestOpenChallenge(phone: string, purpose: OtpPurpose, sql: Sql): Promise<OtpChallenge | null> {
  const rows = await sql.query<ChallengeRow>(
    `select * from otp_challenges where phone = $1 and purpose = $2 and used_at is null and replaced_at is null
     order by created_at desc, id desc limit 1 for update`,
    [phone, purpose],
  );
  return rows[0] ? mapChallenge(rows[0]) : null;
}

// The newest signup challenge for the phone, used or not (signup resend re-sends to its email, A-C1).
export async function latestSignupChallenge(phone: string, sql?: Sql): Promise<OtpChallenge | null> {
  const db = sql ?? (await getSql());
  const rows = await db.query<ChallengeRow>(
    "select * from otp_challenges where phone = $1 and purpose = 'signup' order by created_at desc, id desc limit 1",
    [phone],
  );
  return rows[0] ? mapChallenge(rows[0]) : null;
}

export async function markChallengeUsed(id: number, at: Date, sql: Sql): Promise<void> {
  await sql.query("update otp_challenges set used_at = $2 where id = $1", [id, at]);
}

// Lock state of a phone (AC-6): locked while locked_until is after now.
export async function phoneLockedUntil(phone: string, at: Date, sql?: Sql): Promise<Date | null> {
  const db = sql ?? (await getSql());
  const rows = await db.query<{ locked_until: Date | null }>("select locked_until from otp_phone_state where phone = $1", [phone]);
  const until = rows[0]?.locked_until ?? null;
  return until && until.getTime() > at.getTime() ? until : null;
}

// Inside a verify transaction (review B-1): makes sure the phone's state row exists, locks it `for update` and
// returns whether the phone is locked at `at`.
export async function lockPhoneState(phone: string, at: Date, sql: Sql): Promise<boolean> {
  await sql.query("insert into otp_phone_state (phone) values ($1) on conflict (phone) do nothing", [phone]);
  const rows = await sql.query<{ locked_until: Date | null }>(
    "select locked_until from otp_phone_state where phone = $1 for update",
    [phone],
  );
  const until = rows[0]?.locked_until ?? null;
  return until !== null && until.getTime() > at.getTime();
}

// A wrong code: failed_count + 1; at `lockAt`, locked_until = now + lockMs and the count resets (R2-7.2).
export async function recordWrongCode(phone: string, at: Date, lockAt: number, lockMs: number, sql: Sql): Promise<void> {
  await sql.query(
    `insert into otp_phone_state (phone, failed_count, locked_until) values ($1, 1, null)
     on conflict (phone) do update set failed_count = otp_phone_state.failed_count + 1`,
    [phone],
  );
  await sql.query(
    "update otp_phone_state set failed_count = 0, locked_until = $2 where phone = $1 and failed_count >= $3",
    [phone, new Date(at.getTime() + lockMs), lockAt],
  );
}

export async function resetWrongCodes(phone: string, sql: Sql): Promise<void> {
  await sql.query("update otp_phone_state set failed_count = 0 where phone = $1", [phone]);
}

const SIGNUP_TICKET_MS = 30 * 60_000; // AD-R2-11

export type SignupTicket = { tokenHash: string; phone: string; email: string; noticeVersion: string; consentedAt: Date };

export async function createSignupTicket(input: SignupTicket, at: Date, sql?: Sql): Promise<void> {
  const db = sql ?? (await getSql());
  await db.query(
    `insert into signup_tickets (token_hash, phone, email, notice_version, consented_at, created_at, expires_at)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [input.tokenHash, input.phone, input.email, input.noticeVersion, input.consentedAt, at, new Date(at.getTime() + SIGNUP_TICKET_MS)],
  );
}

export async function findSignupTicket(tokenHash: string, at: Date, sql?: Sql): Promise<SignupTicket | null> {
  const db = sql ?? (await getSql());
  const rows = await db.query<{ token_hash: string; phone: string; email: string; notice_version: string; consented_at: Date }>(
    "select * from signup_tickets where token_hash = $1 and expires_at > $2",
    [tokenHash, at],
  );
  const r = rows[0];
  return r ? { tokenHash: r.token_hash, phone: r.phone, email: r.email, noticeVersion: r.notice_version, consentedAt: r.consented_at } : null;
}

export async function deleteSignupTicket(tokenHash: string, sql?: Sql): Promise<void> {
  const db = sql ?? (await getSql());
  await db.query("delete from signup_tickets where token_hash = $1", [tokenHash]);
}

// One consent row per staff member (S-10); a second call keeps the first row.
export async function insertConsentIfMissing(userId: string, noticeVersion: string, at: Date, sql?: Sql): Promise<void> {
  const db = sql ?? (await getSql());
  await db.query(
    `insert into consents (user_id, notice_version, consented_at)
     select $1::text, $2::text, $3::timestamptz where not exists (select 1 from consents where user_id = $1::text)`,
    [userId, noticeVersion, at],
  );
}

export async function updateOwnerEmail(businessId: string, userId: string, email: string, sql?: Sql): Promise<void> {
  const db = sql ?? (await getSql());
  await db.query("update users set email = $3 where business_id = $1 and id = $2 and role = 'owner'", [businessId, userId, email]);
}

// Owner PIN-state writes (R2-7.5, assumptions.md D-3).
export async function recordWrongPin(businessId: string, userId: string, at: Date, lockAt: number, lockMs: number, sql?: Sql): Promise<void> {
  const db = sql ?? (await getSql());
  await db.tx(async (tx) => {
    await tx.query("update users set pin_failed_count = pin_failed_count + 1 where business_id = $1 and id = $2", [businessId, userId]);
    await tx.query(
      "update users set pin_failed_count = 0, pin_locked_until = $3 where business_id = $1 and id = $2 and pin_failed_count >= $4",
      [businessId, userId, new Date(at.getTime() + lockMs), lockAt],
    );
  });
}

export async function resetWrongPins(businessId: string, userId: string, sql?: Sql): Promise<void> {
  const db = sql ?? (await getSql());
  await db.query("update users set pin_failed_count = 0 where business_id = $1 and id = $2", [businessId, userId]);
}
