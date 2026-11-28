import { readDb } from "@/lib/server/db";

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
