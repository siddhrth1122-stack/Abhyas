import { randomBytes } from "node:crypto";
import { hashSessionToken, SESSION_COOKIE } from "../../src/lib/server/auth/context";
import { createBusinessWithOwner } from "../../src/lib/server/db/businesses";
import type { Sql } from "../../src/lib/server/db/client";
import type { Business, BusinessType, User } from "../../src/lib/types";

// WP-D test helper: a signed-up business with an owner, and session rows inserted directly (WP-C builds the login
// routes in parallel). Returns cookie headers for the owner, staff-mode and staff contexts.

export type OwnerBiz = { business: Business; owner: User; ownerCookie: string };

export async function createOwnerBusiness(
  sql: Sql,
  opts: { name: string; phone: string; type?: BusinessType; at: Date },
): Promise<OwnerBiz> {
  const type = opts.type ?? "hotel";
  const out = await sql.tx((tx) =>
    createBusinessWithOwner(
      tx,
      {
        name: opts.name,
        type,
        customTypeName: type === "custom" ? "Mobile repair" : null,
        plan: "lite",
        phone: opts.phone,
        email: `owner${opts.phone}@example.com`,
        pinHash: "test-hash",
        noticeVersion: "1",
        consentedAt: opts.at,
      },
      opts.at,
    ),
  );
  if ("error" in out) throw new Error(out.error);
  const ownerCookie = await createSession(sql, out.user.id, out.business.id, opts.at, false);
  return { business: out.business, owner: out.user, ownerCookie };
}

export async function createSession(sql: Sql, userId: string, businessId: string, at: Date, staffMode: boolean): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await sql.query(
    "insert into sessions (token_hash, user_id, business_id, staff_mode, created_at, expires_at) values ($1, $2, $3, $4, $5, $6)",
    [hashSessionToken(token), userId, businessId, staffMode, at, new Date(at.getTime() + 30 * 86_400_000)],
  );
  return `${SESSION_COOKIE}=${token}`;
}
