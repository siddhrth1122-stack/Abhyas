import { z } from "zod";
import { readDb, updateDb } from "@/lib/server/db";
import { ORDER, PersonaDraftSchema, toPersona } from "@/lib/server/prompts/personas";
import type { Situation } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// One situation including scripts (spec 2.9). Unknown id: 404 not_found.
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  let situation;
  try {
    const db = await readDb();
    situation = db.situations.find((s) => s.id === id);
  } catch {
    return Response.json({ error: { code: "internal", message: "Could not read data." } }, { status: 500 });
  }
  if (!situation) {
    return Response.json({ error: { code: "not_found", message: "Situation not found." } }, { status: 404 });
  }
  return Response.json({ situation });
}

// PATCH /api/situations/:id (spec 2.9, 4.13 step 7, 5.4; arch AD-3): adds the kept personas once, only to an
// owner situation that has none yet. 1 to 3 personas, at most one per difficulty. The server fills the 5.4
// fields. Unknown id: 404; any other rule broken: 400.
const PatchBody = z
  .object({ personas: z.array(PersonaDraftSchema).min(1).max(3) })
  .refine((b) => new Set(b.personas.map((p) => p.difficulty)).size === b.personas.length, "One persona per difficulty.");

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return Response.json({ error: { code: "bad_request", message: "Body must be JSON." } }, { status: 400 });
  }
  const parsed = PatchBody.safeParse(json);
  let outcome: { status: 200; situation: Situation } | { status: 400 | 404 };
  try {
    outcome = await updateDb((db) => {
      const situation = db.situations.find((s) => s.id === id);
      if (!situation) return { status: 404 as const };
      if (!parsed.success || situation.source !== "owner" || situation.personas.length > 0) return { status: 400 as const };
      situation.personas = parsed.data.personas
        .map(toPersona)
        .sort((a, b) => ORDER.indexOf(a.difficulty) - ORDER.indexOf(b.difficulty));
      return { status: 200 as const, situation };
    });
  } catch {
    return Response.json({ error: { code: "internal", message: "Could not save data." } }, { status: 500 });
  }
  if (outcome.status === 404) {
    return Response.json({ error: { code: "not_found", message: "Situation not found." } }, { status: 404 });
  }
  if (outcome.status !== 200) {
    return Response.json({ error: { code: "bad_request", message: "Personas cannot be added to this situation." } }, { status: 400 });
  }
  return Response.json({ situation: outcome.situation });
}
