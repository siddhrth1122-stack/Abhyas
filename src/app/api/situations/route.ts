import { z } from "zod";
import { createOwnerSituation, listSituations } from "@/lib/server/db/situations";
import { errorResponse, route } from "@/lib/server/http";
import { DraftSchema } from "@/lib/server/prompts/extraction";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// All situations of the business; personas without `script`, with `scripted` (true when the script is not null; S4
// "needs LLM" rule) (spec 2.9, architecture R2-8.2). Staff screens filter out situations with no personas.
export const GET = route(
  async ({ ctx }) => {
    const situations = (await listSituations(ctx.businessId)).map((s) => ({
      ...s,
      personas: s.personas.map(({ script, ...persona }) => ({ ...persona, scripted: script !== null })),
    }));
    return Response.json({ situations });
  },
  { context: { demo: "yes", owner: "yes", staffMode: "yes", staff: "yes" } },
);

const DraftSchemaBody = z.object({ draft: DraftSchema });

// POST /api/situations (spec 2.9, D-20; arch AD-1, AD-4): saves an owner Draft with `personas: []` in the business.
// The route does not check whether the LLM is active (AD-4).
export const POST = route(
  async ({ ctx, request, now }) => {
    let json: unknown;
    try {
      json = await request.json();
    } catch {
      return errorResponse(400, "bad_request", "Body must be JSON.");
    }
    const parsed = DraftSchemaBody.safeParse(json);
    if (!parsed.success) return errorResponse(400, "bad_request", "Invalid draft.");
    const situation = await createOwnerSituation(ctx.businessId, parsed.data.draft, now);
    return Response.json({ situation });
  },
  { context: { demo: "yes", owner: "yes", staffMode: "no", staff: "no" } },
);
