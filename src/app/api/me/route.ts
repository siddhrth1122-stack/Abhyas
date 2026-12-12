import { getUsage } from "@/lib/server/db/usage";
import { route } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/me (architecture R2-8.3): the caller's context, user, business, consent state and usage. `biz` optional
// (demo). Allowed for staff without consent (R2-7.1). ownerEmail only in the owner context.

export const GET = route(
  async ({ ctx, now }) => {
    const b = ctx.business;
    const business = {
      id: b.id,
      name: b.name,
      type: b.type,
      customTypeName: b.customTypeName,
      plan: b.plan,
      isDemo: b.isDemo,
      isTrial: b.isTrial, // spec OQ-56
      ...(ctx.kind === "owner" ? { ownerEmail: ctx.user?.email ?? null } : {}),
    };
    const user = ctx.user ? { id: ctx.user.id, role: ctx.user.role, name: ctx.user.name, roleKey: ctx.user.roleKey } : null;
    const usage = await getUsage(ctx.businessId, b.isDemo, b.plan, now);
    return Response.json({ context: ctx.kind, user, business, consentRequired: ctx.consentRequired, usage });
  },
  { context: { demo: "yes", owner: "yes", staffMode: "yes", staff: "yes" }, allowWithoutConsent: true },
);
