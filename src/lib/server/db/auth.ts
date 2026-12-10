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
