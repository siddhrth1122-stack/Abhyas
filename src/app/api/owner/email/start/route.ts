import { z } from "zod";
import { checkSend, issueSync, requireSignIn } from "@/lib/server/auth/otp";
import { HttpError, route } from "@/lib/server/http";
import { emailField } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/owner/email/start (architecture R2-7.3, AC-10): a code to the new address, purpose email_change, phone =
// the owner's phone, so the same send limit and lock apply. Owner only (not demo, not staff mode). The sign-in check
// of AD-R2-24 also applies, so no on-screen code appears where sign-in is off.

export const POST = route(
  async ({ ctx, body, ip, now }) => {
    if (ctx.business.isTrial) throw new HttpError(403, "trial_blocked", "Not available in a trial account."); // spec OQ-56
    requireSignIn();
    const owner = ctx.user!;
    const phone = owner.phone as string;
    await checkSend("email_change", phone, ip, now);
    const sent = await issueSync(
      { purpose: "email_change", phone, targetEmail: body.email, userId: owner.id, noticeVersion: null, consentedAt: null },
      ip,
      now,
    );
    return Response.json({ ok: true, ...sent });
  },
  {
    context: { demo: "no", owner: "yes", staffMode: "no", staff: "no" },
    body: z.strictObject({ email: emailField }),
  },
);
