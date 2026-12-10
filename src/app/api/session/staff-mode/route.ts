import { setSessionStaffMode } from "@/lib/server/db/auth";
import { route } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/session/staff-mode (architecture R2-7.5): the owner's session enters Staff mode.

export const POST = route(
  async ({ ctx }) => {
    await setSessionStaffMode(ctx.sessionTokenHash as string, true);
    return Response.json({ ok: true });
  },
  { context: { demo: "no", owner: "yes", staffMode: "no", staff: "no" } },
);
