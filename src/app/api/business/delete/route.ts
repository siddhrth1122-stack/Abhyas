import { z } from "zod";
import { SESSION_COOKIE } from "@/lib/server/auth/context";
import { deleteBusiness } from "@/lib/server/db/businesses";
import { HttpError, route } from "@/lib/server/http";
import { log } from "@/lib/server/log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// POST /api/business/delete (spec 5.11, AC-22, architecture R2-7.7). The confirmation must equal the stored name
// exactly (design.md O6: case and spaces included), else 400. Demo businesses, staff mode and staff get 403.

const body = z.object({ confirmName: z.string() });

// The session cookie cleared with the attributes it was set with (architecture R2-7.4).
function clearSessionCookie(request: Request): string {
  const https = new URL(request.url).protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  return `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${https ? "; Secure" : ""}`;
}

export const POST = route(
  async ({ request, ctx, body }) => {
    if (body.confirmName !== ctx.business.name) throw new HttpError(400, "bad_request", "The name does not match.");
    await deleteBusiness(ctx.businessId);
    log("info", "business_deleted", { businessId: ctx.businessId });
    return Response.json({ ok: true }, { headers: { "set-cookie": clearSessionCookie(request) } });
  },
  { context: { demo: "no", owner: "yes", staffMode: "no", staff: "no" }, body },
);
