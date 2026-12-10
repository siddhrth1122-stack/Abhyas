import "server-only";
import { createHash } from "node:crypto";
import type { Business, User } from "../../types";
import { findSession } from "../db/auth";
import { getBusiness } from "../db/businesses";
import { hasConsent } from "../db/users";

// Business context of a request (architecture R2-7.1) and the permission matrix helper (R2-7.6).

export const SESSION_COOKIE = "abhyaas_session";

export type ContextKind = "demo" | "owner" | "staffMode" | "staff";

export type Context = {
  kind: ContextKind;
  businessId: string;
  business: Business;
  user: User | null; // null in the demo context
  sessionTokenHash: string | null; // null in the demo context
  consentRequired: boolean; // true only for a staff context with no consent row (S-10)
};

export type ContextError = { error: { status: 401 | 404; code: "unauthorized" | "not_found" } };

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    if (part.slice(0, i).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(i + 1).trim());
    } catch {
      return null; // review N-3: a malformed value is treated as no cookie
    }
  }
  return null;
}

// Demo: query `biz` names a business with is_demo true (else 404); a session cookie is then ignored.
// Otherwise a valid session cookie gives owner, staff mode or staff. Neither gives 401.
export async function getContext(request: Request, at: Date): Promise<Context | ContextError> {
  const biz = new URL(request.url).searchParams.get("biz");
  if (biz !== null) {
    const business = biz === "" ? null : await getBusiness(biz);
    if (!business || !business.isDemo) return { error: { status: 404, code: "not_found" } };
    return { kind: "demo", businessId: business.id, business, user: null, sessionTokenHash: null, consentRequired: false };
  }
  const token = readCookie(request, SESSION_COOKIE);
  if (!token) return { error: { status: 401, code: "unauthorized" } };
  const tokenHash = hashSessionToken(token);
  const session = await findSession(tokenHash, at);
  if (!session) return { error: { status: 401, code: "unauthorized" } };
  const { user, business } = session;
  if (user.role === "owner") {
    const kind: ContextKind = session.staffMode ? "staffMode" : "owner";
    return { kind, businessId: business.id, business, user, sessionTokenHash: tokenHash, consentRequired: false };
  }
  const consentRequired = !(await hasConsent(user.id));
  return { kind: "staff", businessId: business.id, business, user, sessionTokenHash: tokenHash, consentRequired };
}

// One row of the R2-7.6 matrix: "yes" allowed, "own" only the caller's own staff id, "no" 403.
export type Allowance = "yes" | "own" | "no";
export type PermissionRow = Record<ContextKind, Allowance>;

export function allowance(ctx: Context, row: PermissionRow): Allowance {
  return row[ctx.kind];
}

// For "own" rows: true when staffId is the caller's own id (staff context).
export function isOwnStaff(ctx: Context, staffId: string): boolean {
  return ctx.kind === "staff" && ctx.user !== null && ctx.user.id === staffId;
}
