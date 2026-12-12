import type { RouteEntry } from "../routes";

// Spec OQ-56 trial route (finale).

export const routes: RouteEntry[] = [
  {
    file: "src/app/api/trial/start/route.ts",
    method: "POST",
    contexts: "none",
    valid: { body: { type: "hotel" } },
    invalid: { body: { type: "spaceship" } },
  },
];
