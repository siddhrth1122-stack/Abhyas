import { readDb } from "@/lib/server/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// db "error" and HTTP 500 if the storage adapter cannot read (spec 2.9, architecture AA-5).
export async function GET() {
  const time = new Date().toISOString();
  try {
    await readDb();
    return Response.json({ status: "ok", db: "ok", time });
  } catch {
    return Response.json({ status: "ok", db: "error", time }, { status: 500 });
  }
}
