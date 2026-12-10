import { z } from "zod";
import { isOwnStaff } from "@/lib/server/auth/context";
import { getCertificate } from "@/lib/server/db/progress";
import { errorResponse, route } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/certificate (C1, spec 5.7, OQ-30, AC-42; architecture R2-7.6, R2-8.2). `staffId` is required except for a
// signed-in staff member, who gets their own (another id gives 403). The owner reads any staff member's certificate.
const Query = z.object({ staffId: z.string().min(1).optional() });

export const GET = route(
  async ({ ctx, query }) => {
    let staffId = query.staffId ?? null;
    if (ctx.kind === "staff") {
      if (staffId !== null && !isOwnStaff(ctx, staffId)) return errorResponse(403, "forbidden", "Not allowed.");
      staffId = ctx.user?.id ?? null;
    }
    if (staffId === null) return errorResponse(400, "bad_request", "staffId is required.");
    const data = await getCertificate(ctx.business, staffId);
    if (!data) return errorResponse(404, "not_found", "Not found.");
    return Response.json(data);
  },
  { context: { demo: "yes", owner: "yes", staffMode: "yes", staff: "own" }, query: Query },
);
