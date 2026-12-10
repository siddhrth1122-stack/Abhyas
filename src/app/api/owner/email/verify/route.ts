import { z } from "zod";
import { verifyCode } from "@/lib/server/auth/otp";
import { updateOwnerEmail } from "@/lib/server/db/auth";
import { route } from "@/lib/server/http";
import { codeField } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/owner/email/verify (architecture R2-7.3, AC-10): the new email is saved only on the right code.

export const POST = route(
  async ({ ctx, body, now }) => {
    const owner = ctx.user!;
    const challenge = await verifyCode(owner.phone as string, "email_change", body.code, now, (row) => row.userId === owner.id);
    const email = challenge.targetEmail as string;
    await updateOwnerEmail(ctx.businessId, owner.id, email);
    return Response.json({ ok: true, email });
  },
  {
    context: { demo: "no", owner: "yes", staffMode: "no", staff: "no" },
    body: z.strictObject({ code: codeField }),
  },
);
