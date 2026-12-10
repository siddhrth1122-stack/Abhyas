import type { RouteEntry } from "../routes";

// Routes with no other owner, registered by WP-E (main-session decision for the route-matrix re-run). Neither has a
// business context; /api/log keeps its round-1 shape (AD-10).
export const routes: RouteEntry[] = [
  { file: "src/app/api/config/route.ts", method: "GET", contexts: "none", valid: {}, invalid: null },
  {
    file: "src/app/api/log/route.ts",
    method: "POST",
    contexts: "none",
    valid: { body: { events: [{ event: "turn_end", t: 1, data: {} }] } },
    invalid: { body: { events: [{ event: "", t: 1, data: {} }] } },
  },
];
