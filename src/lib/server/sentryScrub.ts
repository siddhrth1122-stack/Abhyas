import "server-only";
import type { NodeOptions } from "@sentry/nextjs";

// Server-only Sentry (spec 5.10, AC-53, architecture AD-R2-12, R2-14.2). Sentry is started only when SENTRY_DSN is
// non-empty, and only then imported (dynamic import), so with the DSN empty it is never initialised.
//
// Sentry v11 removed `sendDefaultPii`; an unset `dataCollection` now collects everything (user info and IP, cookies,
// headers, bodies, query values, database query data, stack frame variables). So `dataCollection` is set explicitly to
// collect none of these (assumptions D-11).
// Sources (checked 10 December 2026):
// - https://docs.sentry.io/platforms/javascript/migration/v10-to-v11/ ("`sendDefaultPii` was removed. Use
//   `dataCollection` instead.")
// - https://docs.sentry.io/platforms/javascript/guides/nextjs/configuration/options/ (`dataCollection` keys,
//   `beforeSend`, `beforeBreadcrumb`)
// - https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/ (init from instrumentation `register()`,
//   `onRequestError = Sentry.captureRequestError`; no build wrapper needed without source-map upload)

export const SENTRY_DATA_COLLECTION = {
  userInfo: false,
  cookies: false,
  httpBodies: [],
  httpHeaders: false,
  urlQueryParams: false,
  databaseQueryData: false,
  stackFrameVariables: false,
} satisfies NonNullable<NodeOptions["dataCollection"]>;

const SCRUBBED = "[scrubbed]";
const SENSITIVE_KEYS = new Set(["text", "transcript", "turns", "code", "pin", "phone", "email"]);
const KEPT_CONTEXTS = new Set(["runtime", "os"]);

// Indian mobile numbers (10 digits starting 6 to 9, with or without +91 or 91), email addresses, then 4 to 6 digit
// runs (codes and PINs).
const PHONE = /(?:\+?91[\s-]?)?[6-9]\d{9}/g;
const EMAIL = /[^\s@"'<>]+@[^\s@"'<>]+\.[^\s@"'<>]+/g;
const DIGITS = /\b\d{4,6}\b/g;

function scrubString(s: string): string {
  return s.replace(PHONE, SCRUBBED).replace(EMAIL, SCRUBBED).replace(DIGITS, SCRUBBED);
}

function scrubValue(value: unknown): unknown {
  if (typeof value === "string") return scrubString(value);
  if (Array.isArray(value)) return value.map(scrubValue);
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = SENSITIVE_KEYS.has(k.toLowerCase()) ? SCRUBBED : scrubValue(v);
    return out;
  }
  return value;
}

// Pure. Used by beforeSend (events) and beforeBreadcrumb (breadcrumbs). Drops the request body, cookies, headers
// except user-agent, the query string, `extra` and contexts other than runtime and os; then scrubs every remaining
// string and every value under a sensitive key.
export function scrubEvent<T extends object>(event: T): T {
  const e: Record<string, unknown> = { ...(event as Record<string, unknown>) };
  if (e.request && typeof e.request === "object") {
    const request = { ...(e.request as Record<string, unknown>) };
    delete request.data;
    delete request.cookies;
    delete request.query_string;
    if (typeof request.url === "string") request.url = request.url.split("?")[0];
    if (request.headers && typeof request.headers === "object") {
      const headers: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(request.headers)) if (k.toLowerCase() === "user-agent") headers[k] = v;
      request.headers = headers;
    }
    e.request = request;
  }
  delete e.extra;
  if (e.contexts && typeof e.contexts === "object") {
    const contexts: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(e.contexts)) if (KEPT_CONTEXTS.has(k)) contexts[k] = v;
    e.contexts = contexts;
  }
  return scrubValue(e) as T;
}

export function sentryOptions(dsn: string): NodeOptions {
  return {
    dsn,
    dataCollection: SENTRY_DATA_COLLECTION,
    beforeSend: (event) => scrubEvent(event),
    beforeBreadcrumb: (breadcrumb) => scrubEvent(breadcrumb),
  };
}

type SentryModule = { init(options: NodeOptions): unknown };

// Starts Sentry when `dsn` is non-empty; returns whether it did. `load` is injectable for tests.
export async function startSentry(
  dsn: string,
  load: () => Promise<SentryModule> = () => import("@sentry/nextjs"),
): Promise<boolean> {
  if (dsn === "") return false;
  const Sentry = await load();
  Sentry.init(sentryOptions(dsn));
  return true;
}
