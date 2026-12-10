import type { RouteEntry } from "../routes";

// WP-N push subscription routes (architecture R2-8.3, R2-7.6): signed-in staff only.

const ROW = { demo: "no", owner: "no", staffMode: "no", staff: "yes" } as const;
const ENDPOINT = "https://push.example.test/send/abc123";
const KEYS = { p256dh: "p256dh-key", auth: "auth-secret" };

export const routes: RouteEntry[] = [
  {
    file: "src/app/api/push/subscribe/route.ts",
    method: "POST",
    contexts: ROW,
    valid: { body: { endpoint: ENDPOINT, keys: KEYS, lang: "en" } },
    invalid: { body: { endpoint: "http://push.example.test/send/abc123", keys: KEYS, lang: "en" } },
  },
  {
    file: "src/app/api/push/subscribe/route.ts",
    method: "DELETE",
    contexts: ROW,
    valid: { body: { endpoint: ENDPOINT } },
    invalid: { body: {} },
  },
];
