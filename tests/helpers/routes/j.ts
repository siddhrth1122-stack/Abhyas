import type { RouteEntry } from "../routes";

// WP-J routes (architecture R2-20, R2-7.6; assumptions.md D-7).

const DEMO = { biz: "hotel-kesar" };
const ROW = { demo: "yes", owner: "yes", staffMode: "yes", staff: "own" } as const;

export const routes: RouteEntry[] = [
  {
    file: "src/app/api/progress/route.ts",
    method: "GET",
    contexts: ROW,
    valid: { query: { ...DEMO, staffId: "staff-pooja" } },
    invalid: { query: { ...DEMO, staffId: "" } },
    ids: ["hotel-kesar"],
  },
  {
    file: "src/app/api/certificate/route.ts",
    method: "GET",
    contexts: ROW,
    valid: { query: { ...DEMO, staffId: "staff-pooja" } },
    invalid: { query: { ...DEMO, staffId: "" } },
    ids: ["hotel-kesar"],
  },
];
