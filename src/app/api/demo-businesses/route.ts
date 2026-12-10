import { listDemoBusinesses } from "@/lib/server/db/businesses";
import { route } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// GET /api/demo-businesses (architecture R2-8.3, assumptions.md D-6): the A1 cards, demo businesses of shipped types in
// demo_order. No business context.
export const GET = route(
  async () => {
    const businesses = (await listDemoBusinesses()).map((b) => ({
      id: b.id,
      name: b.name,
      city: b.city,
      type: b.type,
      customTypeName: b.customTypeName,
    }));
    return Response.json({ businesses });
  },
  { context: "none" },
);
