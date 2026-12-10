import { z } from "zod";
import { hashSessionToken } from "@/lib/server/auth/context";
import { jsonWithCookies, newToken, signupCookie } from "@/lib/server/auth/cookies";
import { requireSignIn, verifyCode } from "@/lib/server/auth/otp";
import { createSignupTicket } from "@/lib/server/db/auth";
import { findActiveUserByPhone } from "@/lib/server/db/users";
import { HttpError, route } from "@/lib/server/http";
import { codeField, phoneField } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/auth/signup/verify (architecture R2-7.3, AD-R2-11, AD-R2-23). After the right code (now used, wrong
// count reset): 409 phone_in_use when an active user has the phone, with no ticket; else a 30-minute signup ticket in
// the `abhyaas_signup` cookie.

export const POST = route(
  async ({ request, body, now }) => {
    requireSignIn();
    const challenge = await verifyCode(body.phone, "signup", body.code, now);
    if (await findActiveUserByPhone(body.phone)) throw new HttpError(409, "phone_in_use", "This number is already in use.");
    const token = newToken();
    await createSignupTicket(
      {
        tokenHash: hashSessionToken(token),
        phone: body.phone,
        email: challenge.targetEmail as string,
        noticeVersion: challenge.noticeVersion as string,
        consentedAt: challenge.consentedAt as Date,
      },
      now,
    );
    return jsonWithCookies({ ok: true }, [signupCookie(request, token)]);
  },
  { context: "none", body: z.strictObject({ phone: phoneField, code: codeField }) },
);
