import { readDb } from "@/lib/server/db";
import type { Text3 } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/dashboard (P2, spec 2.9, AC-49, arch 5.2). One row per staff member and situation with at least one
// attempt. `passed` is true if any attempt passed. Rows follow staff in db order, then situations in db order (AD-11).
export async function GET() {
  try {
    const db = await readDb();
    const rows: {
      staffId: string;
      staffName: string;
      situationId: string;
      situationTitle: Text3;
      bestScore: number;
      passed: boolean;
      attempts: number;
    }[] = [];
    for (const staff of db.staff) {
      for (const situation of db.situations) {
        const list = db.attempts.filter((a) => a.staffId === staff.id && a.situationId === situation.id);
        if (list.length === 0) continue;
        rows.push({
          staffId: staff.id,
          staffName: staff.name,
          situationId: situation.id,
          situationTitle: situation.title,
          bestScore: Math.max(...list.map((a) => a.result.score)),
          passed: list.some((a) => a.result.passed),
          attempts: list.length,
        });
      }
    }
    return Response.json({ rows });
  } catch {
    return Response.json({ error: { code: "internal", message: "Could not read data." } }, { status: 500 });
  }
}
