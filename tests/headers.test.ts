import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";

// AC-18 config part (spec S-7, architecture R2-9.3): the headers that next.config.mjs sets for every path, and the
// extra /sw.js headers. The check of a running server (Docker, live link) is a QA step.

type HeaderRule = { source: string; headers: { key: string; value: string }[] };

async function rules(): Promise<HeaderRule[]> {
  const url = pathToFileURL(resolve(__dirname, "../next.config.mjs")).href;
  const config = (await import(/* @vite-ignore */ url)).default as { headers?: () => Promise<HeaderRule[]> };
  expect(typeof config.headers).toBe("function");
  return config.headers!();
}

async function headersFor(source: string): Promise<Record<string, string>> {
  const rule = (await rules()).find((r) => r.source === source);
  expect(rule, `rule for ${source}`).toBeDefined();
  return Object.fromEntries(rule!.headers.map((h) => [h.key, h.value]));
}

const PROD_CSP =
  "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; " +
  "media-src 'self' blob:; connect-src 'self'; worker-src 'self'; manifest-src 'self'; font-src 'self'; object-src 'none'; " +
  "base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("AC-18 security headers on every path", () => {
  it("sets the S-7 headers for every path, without HSTS outside Vercel", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL", "");
    const h = await headersFor("/:path*");
    expect(h).toEqual({
      "Content-Security-Policy": PROD_CSP,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "X-Frame-Options": "DENY",
      "Permissions-Policy": "microphone=(self), camera=(), geolocation=()",
    });
  });

  it("adds Strict-Transport-Security when built on Vercel (live link)", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL", "1");
    const h = await headersFor("/:path*");
    expect(h["Strict-Transport-Security"]).toBe("max-age=63072000; includeSubDomains");
    expect(h["Content-Security-Policy"]).toBe(PROD_CSP);
  });

  it("allows eval and websockets only in development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL", "");
    const csp = (await headersFor("/:path*"))["Content-Security-Policy"];
    expect(csp).toContain("script-src 'self' 'unsafe-inline' 'unsafe-eval';");
    expect(csp).toContain("connect-src 'self' ws:;");
  });

  it("serves /sw.js uncached with scope /", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL", "");
    expect(await headersFor("/sw.js")).toEqual({ "Cache-Control": "no-cache", "Service-Worker-Allowed": "/" });
  });
});
