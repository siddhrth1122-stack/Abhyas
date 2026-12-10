import type { RouteEntry } from "../routes";

// WP-D routes (architecture R2-20, R2-7.6; assumptions.md D-7).

const OWNER_ONLY = { demo: "no", owner: "yes", staffMode: "no", staff: "no" } as const;

export const routes: RouteEntry[] = [
  {
    file: "src/app/api/staff/route.ts",
    method: "GET",
    contexts: { demo: "yes", owner: "yes", staffMode: "yes", staff: "no" },
    valid: {},
    invalid: null,
  },
  {
    file: "src/app/api/staff/route.ts",
    method: "POST",
    contexts: OWNER_ONLY,
    valid: { body: { name: "Meera", phone: "9876500001", email: null, roleKey: "front_desk" } },
    invalid: { body: { name: "Meera", phone: "12345", email: null, roleKey: "front_desk" } },
  },
  {
    file: "src/app/api/staff/[id]/route.ts",
    method: "DELETE",
    contexts: OWNER_ONLY,
    valid: { params: { id: "<staff id of business A>" } },
    invalid: null,
  },
  {
    file: "src/app/api/business/delete/route.ts",
    method: "POST",
    contexts: OWNER_ONLY,
    valid: { body: { confirmName: "<business name>" } },
    invalid: { body: { confirmName: 42 } },
  },
  {
    file: "src/app/api/business/plan/route.ts",
    method: "PATCH",
    contexts: OWNER_ONLY,
    valid: { body: { plan: "starter" } },
    invalid: { body: { plan: "gold" } },
  },
];
