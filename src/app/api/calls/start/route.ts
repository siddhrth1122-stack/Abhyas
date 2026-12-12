import { z } from "zod";
import { isOwnStaff } from "@/lib/server/auth/context";
import { errorResponse, route } from "@/lib/server/http";
import { personaInBusiness, getUsage } from "@/lib/server/db/usage";
import { getActiveStaff, hasConsent } from "@/lib/server/db/users";
import { log } from "@/lib/server/log";
import { checkDemoIp } from "@/lib/server/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/calls/start (architecture R2-8.3, R2-10): called when S5 Start is tapped or "shuru karo" is said.
// Refuses a new call with 409 minutes_used_up when the month's minutes are used up (AD-R2-10, AC-36). A call already
// running is not checked again. Who may call it: R2-7.6 and AD-R2-8; staff-mode consent gate: AD-R2-25.

const Body = z.object({
  staffId: z.string().min(1),
  situationId: z.string().min(1),
  personaId: z.string().min(1),
});

export const POST = route(
  async ({ ctx, body, now, ip }) => {
    if (ctx.kind === "staff" && !isOwnStaff(ctx, body.staffId)) return errorResponse(403, "forbidden", "Not allowed.");
    const staff = await getActiveStaff(ctx.businessId, body.staffId);
    if (!staff || !(await personaInBusiness(ctx.businessId, body.situationId, body.personaId))) {
      return errorResponse(400, "bad_request", "Unknown staff, situation or persona.");
    }
    if (ctx.kind === "staffMode" && !(await hasConsent(staff.id))) {
      return errorResponse(403, "consent_required", "Consent is required first.");
    }
    const usage = await getUsage(ctx.businessId, ctx.business.isDemo, ctx.business.plan, now);
    // Spec OQ-56: a trial business has no minutes cap.
    if (usage.blocked && !ctx.business.isTrial) return errorResponse(409, "minutes_used_up", "This month's practice minutes are used up.", { usage });
    // Spec OQ-52: per-IP cap on demo minutes (30 per 24 hours).
    if (ctx.business.isDemo && !(await checkDemoIp(ip, now))) {
      log("warn", "rate_limited", { kind: "demo" });
      return errorResponse(429, "rate_limited", "Too many demo practice minutes from this network today.");
    }
    return Response.json({ ok: true, usage });
  },
  {
    context: { demo: "yes", owner: "no", staffMode: "yes", staff: "own" },
    body: Body,
  },
);
