import { HttpError, route } from "@/lib/server/http";
import { removeStaff } from "@/lib/server/db/users";
import { log } from "@/lib/server/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// DELETE /api/staff/:id (architecture R2-8.3, spec 5.4, AC-12). An id that is not an active staff member of the
// caller's business gives 404 (S-3).
export const DELETE = route(
  async ({ ctx, params, now }) => {
    const staffId = params.id ?? "";
    const removed = await removeStaff(ctx.businessId, ctx.user!.id, staffId, now);
    if (!removed) throw new HttpError(404, "not_found", "Not found.");
    log("info", "staff_removed", { businessId: ctx.businessId, staffId });
    return Response.json({ ok: true });
  },
  { context: { demo: "no", owner: "yes", staffMode: "no", staff: "no" } },
);
