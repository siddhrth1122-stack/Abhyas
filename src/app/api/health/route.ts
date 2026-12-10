import { getSql } from "@/lib/server/db/client";
import { LATEST_VERSION } from "@/lib/server/db/migrations";
import { route } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// db "ok" when `select 1` works and the schema is at the latest version; else HTTP 500 with db "error"
// (architecture R2-8.2, R1 AA-5). No business context.
export const GET = route(
  async ({ now }) => {
    const time = now.toISOString();
    try {
      const sql = await getSql();
      await sql.query("select 1");
      const rows = await sql.query<{ ok: boolean }>("select exists (select 1 from schema_migrations where version = $1) as ok", [
        LATEST_VERSION,
      ]);
      if (!rows[0].ok) return Response.json({ status: "ok", db: "error", time }, { status: 500 });
      return Response.json({ status: "ok", db: "ok", time });
    } catch {
      return Response.json({ status: "ok", db: "error", time }, { status: 500 });
    }
  },
  { context: "none" },
);
