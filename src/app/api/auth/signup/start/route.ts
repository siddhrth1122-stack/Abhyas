import { z } from "zod";
import { checkSend, issueSync, requireSignIn } from "@/lib/server/auth/otp";
import { route } from "@/lib/server/http";
import { emailField, phoneField, PRIVACY_NOTICE_VERSION } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/auth/signup/start (architecture R2-7.3, R2-8.3, AD-R2-23): validates, applies the limits and sends the
// code to the typed email. No phone-in-use check here; that runs at verify.

export const POST = route(
  async ({ body, ip, now }) => {
    requireSignIn();
    await checkSend("signup", body.phone, ip, now);
    const sent = await issueSync(
      {
        purpose: "signup",
        phone: body.phone,
        targetEmail: body.email,
        userId: null,
        noticeVersion: body.noticeVersion,
        consentedAt: now,
      },
      ip,
      now,
    );
    return Response.json({ ok: true, ...sent });
  },
  {
    context: "none",
    body: z.strictObject({
      phone: phoneField,
      email: emailField,
      consent: z.literal(true),
      noticeVersion: z.literal(PRIVACY_NOTICE_VERSION),
    }),
  },
);
