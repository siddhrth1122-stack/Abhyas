import { errorResponse, route } from "@/lib/server/http";
import { cronAuthorized, runJob } from "@/lib/server/jobs/runJob";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Called by Vercel Cron at 03:00 IST (architecture R2-8.3, R2-11). 401 when CRON_SECRET is empty or does not match.
export const GET = route(
  async ({ request, now }) => {
    if (!cronAuthorized(request)) return errorResponse(401, "unauthorized", "Not allowed.");
    return Response.json(await runJob("demo-reset", now));
  },
  { context: "none" },
);
