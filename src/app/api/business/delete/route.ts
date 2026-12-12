import { z } from "zod";
import { clearSessionCookie } from "@/lib/server/auth/cookies";
import { deleteBusiness } from "@/lib/server/db/businesses";
import { HttpError, route } from "@/lib/server/http";
import { log } from "@/lib/server/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/business/delete (spec 5.11, AC-22, architecture R2-7.7). The confirmation must equal the stored name
// exactly (design.md O6: case and spaces included), else 400. Demo businesses, staff mode and staff get 403.

const body = z.object({ confirmName: z.string() });

export const POST = route(
  async ({ request, ctx, body }) => {
    if (ctx.business.isTrial) throw new HttpError(403, "trial_blocked", "Not available in a trial account."); // spec OQ-56
    if (body.confirmName !== ctx.business.name) throw new HttpError(400, "bad_request", "The name does not match.");
    await deleteBusiness(ctx.businessId);
    log("info", "business_deleted", { businessId: ctx.businessId });
    return Response.json({ ok: true }, { headers: { "set-cookie": clearSessionCookie(request) } });
  },
  { context: { demo: "no", owner: "yes", staffMode: "no", staff: "no" }, body },
);
