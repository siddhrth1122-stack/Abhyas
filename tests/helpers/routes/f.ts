import type { RouteEntry } from "../routes";

// WP-F routes (assumptions.md A-12, D-7).

export const routes: RouteEntry[] = [
  {
    file: "src/app/api/calls/start/route.ts",
    method: "POST",
    contexts: { demo: "yes", owner: "no", staffMode: "yes", staff: "own" },
    valid: {
      query: { biz: "hotel-kesar" },
      body: { staffId: "staff-ravi", situationId: "sit-early-checkin", personaId: "p-emma" },
    },
    invalid: { query: { biz: "hotel-kesar" }, body: { staffId: "staff-ravi" } },
    ids: ["hotel-kesar"],
  },
];
