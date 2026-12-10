import { z } from "zod";
import { CSV_HEADER, csvText, encodeCsv, istIso } from "@/lib/csv";
import { csvRows } from "@/lib/server/db/attempts";
import { route } from "@/lib/server/http";
import { istDateField } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/export (WP-K, spec 5.8, AC-49; architecture R2-8.3): CSV of this business's attempts in the IST date range.
const Query = z.object({ from: istDateField, to: istDateField });

export const GET = route(
  async ({ ctx, query }) => {
    const rows = await csvRows(ctx.businessId, query.from, query.to);
    const body = encodeCsv([
      [...CSV_HEADER],
      ...rows.map((r) => [csvText(r.staff), csvText(r.situation), csvText(r.persona), r.score, r.pass, istIso(r.startedAt), r.durationSec]),
    ]);
    return new Response(body, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="abhyaas-${query.from}-${query.to}.csv"`,
      },
    });
  },
  { context: { demo: "yes", owner: "yes", staffMode: "no", staff: "no" }, query: Query },
);
