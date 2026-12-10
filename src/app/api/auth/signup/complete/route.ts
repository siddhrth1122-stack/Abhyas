import { z } from "zod";
import { SHIPPED_TYPES } from "@/lib/businessTypes";
import { hashSessionToken, readCookie } from "@/lib/server/auth/context";
import { clearSignupCookie, jsonWithCookies, newToken, sessionCookie, SIGNUP_COOKIE } from "@/lib/server/auth/cookies";
import { hashSecret, requireSignIn } from "@/lib/server/auth/otp";
import { createSession, deleteSignupTicket, findSignupTicket } from "@/lib/server/db/auth";
import { createBusinessWithOwner } from "@/lib/server/db/businesses";
import { getSql } from "@/lib/server/db/client";
import { HttpError, route } from "@/lib/server/http";
import { pinField, planKeyField, typeKeyField } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/auth/signup/complete (architecture R2-7.3, AD-R2-11): one transaction creates the business, owner,
// consent row (time and version from the start step), starter copy and session, and deletes the ticket. The phone is
// checked again inside it (AC-11). Only shipped types (AC-23); Custom needs a type name.

const Body = z
  .strictObject({
    businessName: z.string().trim().min(1).max(80),
    type: typeKeyField.refine((t) => SHIPPED_TYPES.includes(t)),
    customTypeName: z.string().trim().min(1).max(40).nullable(),
    plan: planKeyField,
    pin: pinField,
  })
  .refine((b) => (b.type === "custom") === (b.customTypeName !== null));

export const POST = route(
  async ({ request, body, now }) => {
    requireSignIn();
    const raw = readCookie(request, SIGNUP_COOKIE);
    const ticket = raw ? await findSignupTicket(hashSessionToken(raw), now) : null;
    if (!ticket) throw new HttpError(401, "unauthorized", "The sign-up has expired. Please start again.");
    const pinHash = await hashSecret(body.pin);
    const token = newToken();
    const sql = await getSql();
    // Review N-4: a parallel completion for the same phone can pass the count check and then trip the unique index
    // users_active_phone (23505); the transaction is rolled back and that is phone_in_use too.
    const created = await sql.tx(async (tx) => {
      const made = await createBusinessWithOwner(
        tx,
        {
          name: body.businessName,
          type: body.type,
          customTypeName: body.customTypeName,
          plan: body.plan,
          phone: ticket.phone,
          email: ticket.email,
          pinHash,
          noticeVersion: ticket.noticeVersion,
          consentedAt: ticket.consentedAt,
        },
        now,
      );
      if ("error" in made) return made;
      await createSession({ tokenHash: hashSessionToken(token), userId: made.user.id, businessId: made.business.id }, now, tx);
      await deleteSignupTicket(ticket.tokenHash, tx);
      return made;
    }).catch((err: unknown) => {
      const e = err as { code?: unknown; constraint?: unknown } | null;
      if (e?.code === "23505" && e.constraint === "users_active_phone") return { error: "phone_in_use" as const };
      throw err;
    });
    if ("error" in created) throw new HttpError(409, "phone_in_use", "This number is already in use.");
    return jsonWithCookies({ business: created.business, user: created.user }, [
      sessionCookie(request, token),
      clearSignupCookie(request),
    ]);
  },
  { context: "none", body: Body },
);
