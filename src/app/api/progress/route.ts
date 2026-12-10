import { z } from "zod";
import { isOwnStaff } from "@/lib/server/auth/context";
import { getProgress } from "@/lib/server/db/progress";
import { errorResponse, route } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/progress (P1, spec 5.7, AC-41; architecture R2-7.6, R2-8.2). Owner and demo: all staff, or one with
// `staffId`. Staff mode: `staffId` required. Signed-in staff: own only (another id gives 403, none means self).
const Query = z.object({ staffId: z.string().min(1).optional() });

export const GET = route(
  async ({ ctx, query }) => {
    let staffId = query.staffId ?? null;
    if (ctx.kind === "staff") {
      if (staffId !== null && !isOwnStaff(ctx, staffId)) return errorResponse(403, "forbidden", "Not allowed.");
      staffId = ctx.user?.id ?? null;
    } else if (ctx.kind === "staffMode" && staffId === null) {
      return errorResponse(400, "bad_request", "staffId is required.");
    }
    const staff = await getProgress(ctx.businessId, staffId);
    if (staffId !== null && staff.length === 0) return errorResponse(404, "not_found", "Not found.");
    return Response.json({ staff });
  },
  { context: { demo: "yes", owner: "yes", staffMode: "yes", staff: "own" }, query: Query },
);
