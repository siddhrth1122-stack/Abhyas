import { z } from "zod";
import { hashSessionToken, readCookie, SESSION_COOKIE } from "@/lib/server/auth/context";
import { jsonWithCookies, newToken, sessionCookie } from "@/lib/server/auth/cookies";
import { requireSignIn, verifyCode } from "@/lib/server/auth/otp";
import { createSession, deleteSession } from "@/lib/server/db/auth";
import { findActiveUserByPhone, hasConsent } from "@/lib/server/db/users";
import { route } from "@/lib/server/http";
import { log } from "@/lib/server/log";
import { codeField, phoneField } from "@/lib/validation";
import type { User } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/auth/login/verify (architecture R2-7.3, R2-7.4, AD-R2-21). The right code creates the session; a silent
// row, no row, or a user who can no longer log in (removed, or no email) gives otp_wrong (A-C4).

export const POST = route(
  async ({ request, body, now }) => {
    requireSignIn();
    let user: User | null = null;
    await verifyCode(body.phone, "login", body.code, now, async (row, tx) => {
      const found = await findActiveUserByPhone(body.phone, tx);
      if (!found || found.id !== row.userId || found.email === null) return false;
      user = found;
      return true;
    });
    const u = user as unknown as User;
    // A new login on the same device deletes the previous session from its cookie first (R2-7.4).
    const old = readCookie(request, SESSION_COOKIE);
    if (old) await deleteSession(hashSessionToken(old));
    const token = newToken();
    await createSession({ tokenHash: hashSessionToken(token), userId: u.id, businessId: u.businessId }, now);
    const consentRequired = u.role === "staff" && !(await hasConsent(u.id));
    log("info", "login_ok", { role: u.role });
    return jsonWithCookies({ role: u.role, consentRequired }, [sessionCookie(request, token)]);
  },
  { context: "none", body: z.strictObject({ phone: phoneField, code: codeField }) },
);
