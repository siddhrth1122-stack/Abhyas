export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// db is a placeholder "ok" until the storage check is added in T3 (spec T2).
export function GET() {
  return Response.json({ status: "ok", db: "ok", time: new Date().toISOString() });
}
