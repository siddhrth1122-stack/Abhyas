import { z } from "zod";
import { changePlan } from "@/lib/server/db/businesses";
import { getUsage } from "@/lib/server/db/usage";
import { HttpError, route } from "@/lib/server/http";
import { planKeyField } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// PATCH /api/business/plan (spec 5.5, AC-33, architecture R2-8.3). The new included minutes apply at once, because
// usage reads them from the current plan. Demo businesses, staff mode and staff get 403.

const body = z.object({ plan: planKeyField });

export const PATCH = route(
  async ({ ctx, body, now }) => {
    const business = await changePlan(ctx.businessId, body.plan);
    if (!business) throw new HttpError(403, "forbidden", "Not allowed.");
    const usage = await getUsage(business.id, business.isDemo, business.plan, now);
    return Response.json({ business, usage });
  },
  { context: { demo: "no", owner: "yes", staffMode: "no", staff: "no" }, body },
);
