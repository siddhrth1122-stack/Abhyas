import { randomBytes } from "node:crypto";
import { readDb, updateDb } from "@/lib/server/db";
import { DraftSchema } from "@/lib/server/prompts/extraction";
import type { Situation } from "@/lib/types";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// All situations; personas without `script` (spec 2.9). Staff screens filter out situations with no personas.
export async function GET() {
  try {
    const db = await readDb();
    const situations = db.situations.map((s) => ({
      ...s,
      personas: s.personas.map(({ script: _script, ...persona }) => persona),
    }));
    return Response.json({ situations });
  } catch {
    return Response.json({ error: { code: "internal", message: "Could not read data." } }, { status: 500 });
  }
}

const DraftSchemaBody = z.object({ draft: DraftSchema });

// POST /api/situations (spec 2.9, D-20; arch AD-1, AD-4): saves an owner Draft with `personas: []`.
// The route does not check whether the LLM is active (AD-4).
export async function POST(request: Request) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return Response.json({ error: { code: "bad_request", message: "Body must be JSON." } }, { status: 400 });
  }
  const parsed = DraftSchemaBody.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: { code: "bad_request", message: "Invalid draft." } }, { status: 400 });
  }
  const situation: Situation = {
    id: `sit-${randomBytes(6).toString("hex")}`,
    ...parsed.data.draft,
    personas: [],
    source: "owner",
    createdAt: new Date().toISOString(),
  };
  try {
    await updateDb((db) => {
      db.situations.push(situation);
    });
  } catch {
    return Response.json({ error: { code: "internal", message: "Could not save data." } }, { status: 500 });
  }
  return Response.json({ situation });
}
