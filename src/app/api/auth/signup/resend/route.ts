import { z } from "zod";
import { checkSend, issueSync, requireSignIn } from "@/lib/server/auth/otp";
import { latestSignupChallenge } from "@/lib/server/db/auth";
import { HttpError, route } from "@/lib/server/http";
import { phoneField } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/auth/signup/resend { phone } (architecture R2-8.3): a new code to the email, notice version and consent
// time of the newest signup challenge for the phone; none gives 400 (assumptions A-C1).

export const POST = route(
  async ({ body, ip, now }) => {
    requireSignIn();
    await checkSend("signup", body.phone, ip, now);
    const last = await latestSignupChallenge(body.phone);
    if (!last || !last.targetEmail) throw new HttpError(400, "bad_request", "Start the sign-up again.");
    const sent = await issueSync(
      {
        purpose: "signup",
        phone: body.phone,
        targetEmail: last.targetEmail,
        userId: null,
        noticeVersion: last.noticeVersion,
        consentedAt: last.consentedAt,
      },
      ip,
      now,
    );
    return Response.json({ ok: true, ...sent });
  },
  { context: "none", body: z.strictObject({ phone: phoneField }) },
);
