import { readDb } from "@/lib/server/db";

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
