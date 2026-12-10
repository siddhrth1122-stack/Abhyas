import { z } from "zod";
import { addPersonas, getSituation } from "@/lib/server/db/situations";
import { errorResponse, route } from "@/lib/server/http";
import { ORDER, PersonaDraftSchema, toPersona } from "@/lib/server/prompts/personas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// One situation of the business including scripts (spec 2.9). Unknown id or another business's id: 404 not_found
// (S-3, AC-15).
export const GET = route(
  async ({ ctx, params }) => {
    const situation = await getSituation(ctx.businessId, params.id);
    if (!situation) return errorResponse(404, "not_found", "Situation not found.");
    return Response.json({ situation });
  },
  { context: { demo: "yes", owner: "yes", staffMode: "yes", staff: "yes" } },
);

// PATCH /api/situations/:id (spec 2.9, 4.13 step 7, 5.4; arch AD-3): adds the kept personas once, only to an
// owner situation that has none yet. 1 to 3 personas, at most one per difficulty. The server fills the 5.4
// fields. Unknown id: 404; any other rule broken: 400.
const PatchBody = z
  .object({ personas: z.array(PersonaDraftSchema).min(1).max(3) })
  .refine((b) => new Set(b.personas.map((p) => p.difficulty)).size === b.personas.length, "One persona per difficulty.");

export const PATCH = route(
  async ({ ctx, request, params }) => {
    let json: unknown;
    try {
      json = await request.json();
    } catch {
      return errorResponse(400, "bad_request", "Body must be JSON.");
    }
    const parsed = PatchBody.safeParse(json);
    const notFound = () => errorResponse(404, "not_found", "Situation not found.");
    const bad = () => errorResponse(400, "bad_request", "Personas cannot be added to this situation.");
    if (!parsed.success) return (await getSituation(ctx.businessId, params.id)) ? bad() : notFound();
    const personas = parsed.data.personas.map(toPersona).sort((a, b) => ORDER.indexOf(a.difficulty) - ORDER.indexOf(b.difficulty));
    const out = await addPersonas(ctx.businessId, params.id, personas);
    if (out.status === "not_found") return notFound();
    if (out.status === "bad_request") return bad();
    return Response.json({ situation: out.situation });
  },
  { context: { demo: "yes", owner: "yes", staffMode: "no", staff: "no" } },
);
