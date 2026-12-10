import type { RouteEntry } from "../routes";

// WP-K export route (architecture R2-8.3): owner and demo only.
export const routes: RouteEntry[] = [
  {
    file: "src/app/api/export/route.ts",
    method: "GET",
    contexts: { demo: "yes", owner: "yes", staffMode: "no", staff: "no" },
    valid: { query: { from: "2026-12-01", to: "2026-12-10" } },
    invalid: { query: { from: "2026-12-01" } },
  },
];
