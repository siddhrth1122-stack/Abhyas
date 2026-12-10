import { z } from "zod";
import { dashboardRows, dashboardStaff } from "@/lib/server/db/attempts";
import { getUsage } from "@/lib/server/db/usage";
import { route } from "@/lib/server/http";
import { istDateField } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/dashboard (P2, spec 2.9, AC-47, AC-48, R1 AC-49; architecture R2-8.2). One row per staff member
// (removed staff included, `removed` true) and situation with at least one attempt matching the filters: `passed` is
// true if any attempt passed; staff then situation order (AD-11). `staff` lists active staff with their last practice
// and ignores the filters; `usage` is this IST month's minutes.
const Query = z.object({
  staffId: z.string().optional(),
  situationId: z.string().optional(),
  from: istDateField.optional(),
  to: istDateField.optional(),
});

export const GET = route(
  async ({ ctx, query, now }) => {
    const [rows, staff, usage] = await Promise.all([
      dashboardRows(ctx.businessId, query),
      dashboardStaff(ctx.businessId),
      getUsage(ctx.businessId, ctx.business.isDemo, ctx.business.plan, now),
    ]);
    return Response.json({ rows, staff, usage });
  },
  { context: { demo: "yes", owner: "yes", staffMode: "no", staff: "no" }, query: Query },
);
