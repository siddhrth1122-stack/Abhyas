import type { RouteEntry } from "../routes";

// WP-M cron routes (architecture R2-8.3). No business context; they need `Authorization: Bearer <CRON_SECRET>` and
// take no query or body.
export const routes: RouteEntry[] = [
  { file: "src/app/api/cron/demo-reset/route.ts", method: "GET", contexts: "none", valid: {}, invalid: null },
  { file: "src/app/api/cron/reminders/route.ts", method: "GET", contexts: "none", valid: {}, invalid: null },
  { file: "src/app/api/cron/backup/route.ts", method: "GET", contexts: "none", valid: {}, invalid: null },
];
