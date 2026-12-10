import "server-only";
import { after } from "next/server";
import type { z } from "zod";
import { getContext, type Context, type PermissionRow } from "./auth/context";
import { now } from "./clock";
import { log } from "./log";
import { checkPaid, type PaidKind } from "./rateLimit";

// Route wrapper and errors (architecture R2-8.1). In order: Origin check, context and permission (R2-7), consent gate
// (S-10), zod validation of query and body (S-6), rate limit (R2-9.1, paid routes only), the handler, error mapping.
// Error envelope as R1: { error: { code, message } }.

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly extra: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export function errorResponse(status: number, code: string, message: string, extra: Record<string, unknown> = {}): Response {
  return Response.json({ error: { code, message }, ...extra }, { status });
}

// Runs a task after the response is sent (Next.js `after()`), so its outcome cannot change the status or the
// timing (AD-R2-21). Tests swap it for an inline call with setAfterResponseForTests.
type AfterTask = () => Promise<void>;
let afterOverride: ((task: AfterTask) => void) | null = null;

export function afterResponse(task: AfterTask): void {
  if (afterOverride) afterOverride(task);
  else after(task);
}

// Tests only; null restores Next.js `after()`.
export function setAfterResponseForTests(fn: ((task: AfterTask) => void) | null): void {
  afterOverride = fn;
}

// First entry of x-forwarded-for, else "unknown" (R2-9.1).
export function clientIp(request: Request): string {
  const first = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  return first === "" ? "unknown" : first;
}

// Non-GET requests with an Origin header whose host differs from the request host are refused.
// The request host is the `Host` header (the host the browser used), not `request.url`: the standalone server the
// Dockerfile runs builds `request.url` from its bind address (`HOSTNAME=0.0.0.0`) (QA B-1). On Vercel, `host` is
// the domain as accessed by the client and `x-forwarded-host` is identical to it
// (https://vercel.com/docs/headers/request-headers), so `X-Forwarded-Host` is not needed.
function originAllowed(request: Request): boolean {
  if (request.method === "GET" || request.method === "HEAD") return true;
  const origin = request.headers.get("origin");
  if (origin === null) return true;
  try {
    return new URL(origin).host === (request.headers.get("host") ?? new URL(request.url).host);
  } catch {
    return false;
  }
}

export type RouteOptions<Q, B> = {
  // "none": no business context (health, config, demo-businesses, log, auth, cron). Otherwise the R2-7.6 row.
  context: "none" | PermissionRow;
  query?: z.ZodType<Q>;
  body?: z.ZodType<B>;
  paid?: PaidKind;
  // Staff context without consent passes (GET /api/me, POST /api/consent, POST /api/auth/logout).
  allowWithoutConsent?: boolean;
};

export type RouteArgs<Q, B, C> = {
  request: Request;
  ctx: C;
  query: Q;
  body: B;
  params: Record<string, string>;
  now: Date;
  ip: string;
};

type NextRouteContext = { params: Promise<Record<string, string>> };

export function route<Q = Record<string, never>, B = undefined>(
  handler: (args: RouteArgs<Q, B, Context>) => Response | Promise<Response>,
  options: RouteOptions<Q, B> & { context: PermissionRow },
): (request: Request, next?: NextRouteContext) => Promise<Response>;
export function route<Q = Record<string, never>, B = undefined>(
  handler: (args: RouteArgs<Q, B, null>) => Response | Promise<Response>,
  options: RouteOptions<Q, B> & { context: "none" },
): (request: Request, next?: NextRouteContext) => Promise<Response>;
export function route<Q, B>(
  // `never`: each overload above fixes ctx to Context or null.
  handler: (args: RouteArgs<Q, B, never>) => Response | Promise<Response>,
  options: RouteOptions<Q, B>,
): (request: Request, next?: NextRouteContext) => Promise<Response> {
  return async (request, next) => {
    const at = now();
    const url = new URL(request.url);
    try {
      if (!originAllowed(request)) return errorResponse(403, "forbidden", "Origin not allowed.");

      let ctx: Context | null = null;
      if (options.context !== "none") {
        const found = await getContext(request, at);
        if ("error" in found) {
          const message = found.error.status === 401 ? "Please log in." : "Not found.";
          return errorResponse(found.error.status, found.error.code, message);
        }
        if (options.context[found.kind] === "no") return errorResponse(403, "forbidden", "Not allowed.");
        if (found.consentRequired && !options.allowWithoutConsent) {
          return errorResponse(403, "consent_required", "Consent is required first.");
        }
        ctx = found;
      }

      const rawQuery: Record<string, string> = {};
      for (const [k, v] of url.searchParams) if (k !== "biz") rawQuery[k] = v;
      let query = {} as Q;
      if (options.query) {
        const parsed = options.query.safeParse(rawQuery);
        if (!parsed.success) return errorResponse(400, "bad_request", "Invalid query.");
        query = parsed.data;
      }

      let body = undefined as B;
      if (options.body) {
        let json: unknown;
        try {
          json = await request.json();
        } catch {
          return errorResponse(400, "bad_request", "Body must be JSON.");
        }
        const parsed = options.body.safeParse(json);
        if (!parsed.success) return errorResponse(400, "bad_request", "Invalid body.");
        body = parsed.data;
      }

      const ip = clientIp(request);
      if (options.paid && ctx) {
        const limit = await checkPaid(options.paid, ip, ctx.businessId, at);
        if (!limit.ok) {
          log("warn", "rate_limited", { kind: limit.kind });
          return errorResponse(429, "rate_limited", "Too many requests. Please wait a minute.");
        }
      }

      const params = next ? await next.params : {};
      return await handler({ request, ctx: ctx as never, query, body, params, now: at, ip });
    } catch (err) {
      if (err instanceof HttpError) return errorResponse(err.status, err.code, err.message, err.extra);
      // R2-6: database errors are logged with operation and error code only, never the message.
      const code = (err as { code?: unknown } | null)?.code;
      if (typeof code === "string") log("error", "db_error", { operation: `${request.method} ${url.pathname}`, code });
      return errorResponse(500, "internal", "Something went wrong.");
    }
  };
}
