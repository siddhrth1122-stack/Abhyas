import { z } from "zod";
import { insertConsentIfMissing } from "@/lib/server/db/auth";
import { getActiveStaff } from "@/lib/server/db/users";
import { HttpError, route } from "@/lib/server/http";
import { PRIVACY_NOTICE_VERSION } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/consent (architecture R2-7.3, AD-R2-25, spec S-10, OQ-33). Staff context: for the caller (staffId absent
// or the caller's own id, else 403). Staff-mode context: staffId required and must be an active staff member of the
// business (else 404); the row is stored for that staff member.

export const POST = route(
  async ({ ctx, body, now }) => {
    let userId: string;
    if (ctx.kind === "staffMode") {
      if (!body.staffId) throw new HttpError(400, "bad_request", "staffId is required in Staff mode.");
      const staff = await getActiveStaff(ctx.businessId, body.staffId);
      if (!staff) throw new HttpError(404, "not_found", "Not found.");
      userId = staff.id;
    } else {
      const own = ctx.user!.id;
      if (body.staffId !== undefined && body.staffId !== own) throw new HttpError(403, "forbidden", "Not allowed.");
      userId = own;
    }
    await insertConsentIfMissing(userId, body.noticeVersion, now);
    return Response.json({ ok: true });
  },
  {
    context: { demo: "no", owner: "no", staffMode: "yes", staff: "yes" },
    allowWithoutConsent: true,
    body: z.strictObject({ noticeVersion: z.literal(PRIVACY_NOTICE_VERSION), staffId: z.string().min(1).optional() }),
  },
);
