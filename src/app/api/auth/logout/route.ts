import { clearSessionCookie, jsonWithCookies } from "@/lib/server/auth/cookies";
import { deleteSession } from "@/lib/server/db/auth";
import { route } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/auth/logout (architecture R2-7.4, R2-7.6, AD-R2-19): deletes the session row and clears the cookie.
// 401 with no session, 403 in staff mode. In the demo context the cookie is ignored and nothing changes (A-C2).

export const POST = route(
  async ({ request, ctx }) => {
    if (ctx.kind === "demo" || !ctx.sessionTokenHash) return Response.json({ ok: true });
    await deleteSession(ctx.sessionTokenHash);
    return jsonWithCookies({ ok: true }, [clearSessionCookie(request)]);
  },
  { context: { demo: "yes", owner: "yes", staffMode: "no", staff: "yes" }, allowWithoutConsent: true },
);
