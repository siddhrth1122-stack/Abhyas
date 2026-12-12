import { useCallback, useEffect, useState } from "react";
import type { BusinessType, PlanKey, Usage } from "../types";
import { withBiz } from "./api";

// Client calls that need the HTTP status and the server error code (architecture R2-8.1), which getJson and postJson
// in api.ts drop. Adds `biz` like the other client calls.

export type ApiResult<T> = { ok: boolean; status: number; code: string | null; data: T | null };

// `status` 0 and code "network" mean the request failed or timed out.
export async function callApi<T = Record<string, unknown>>(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  url: string,
  body?: unknown,
  timeoutMs = 10000,
): Promise<ApiResult<T>> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(withBiz(url), {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctrl.signal,
    });
    let data: unknown = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    const err = (data as { error?: { code?: unknown } } | null)?.error;
    const code = !res.ok ? (typeof err?.code === "string" ? err.code : "error") : null;
    return { ok: res.ok, status: res.status, code, data: data as T | null };
  } catch {
    return { ok: false, status: 0, code: "network", data: null };
  } finally {
    clearTimeout(timer);
  }
}

// True when the page URL carries `biz` (the demo path, AD-R2-7).
export function onDemoPath(): boolean {
  return typeof window !== "undefined" && new URLSearchParams(window.location.search).get("biz") !== null;
}

// GET /api/me (architecture R2-8.3).
export type Me = {
  context: "demo" | "owner" | "staffMode" | "staff";
  user: { id: string; role: "owner" | "staff"; name: string; roleKey: string | null } | null;
  business: {
    id: string;
    name: string;
    type: BusinessType;
    customTypeName: string | null;
    plan: PlanKey | null;
    isDemo: boolean;
    isTrial?: boolean; // spec OQ-56
    ownerEmail?: string | null;
  };
  consentRequired: boolean;
  usage: Usage;
};

export type MeState =
  | { status: "loading" }
  | { status: "error" } // load failed
  | { status: "denied"; httpStatus: number } // 401, 403 or 404
  | { status: "ok"; me: Me };

export function useMe(): MeState & { reload: () => void } {
  const [state, setState] = useState<MeState>({ status: "loading" });
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    void callApi<Me>("GET", "/api/me").then((r) => {
      if (!live) return;
      if (r.ok && r.data) setState({ status: "ok", me: r.data });
      else if (r.status === 401 || r.status === 403 || r.status === 404) setState({ status: "denied", httpStatus: r.status });
      else setState({ status: "error" });
    });
    return () => {
      live = false;
    };
  }, [n]);
  const reload = useCallback(() => {
    setState({ status: "loading" });
    setN((v) => v + 1);
  }, []);
  return { ...state, reload };
}

// The fields of GET /api/config that the step 1 screens use (architecture R2-8.2).
export type AuthConfig = { auth: { otpMode: "demo" | "email"; signIn: boolean; trial?: boolean } };

export type AuthConfigState = { status: "loading" } | { status: "error" } | { status: "ok"; auth: AuthConfig["auth"] };

export function useAuthConfig(): AuthConfigState & { retry: () => void } {
  const [state, setState] = useState<AuthConfigState>({ status: "loading" });
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    void callApi<AuthConfig>("GET", "/api/config").then((r) => {
      if (!live) return;
      setState(r.ok && r.data?.auth ? { status: "ok", auth: r.data.auth } : { status: "error" });
    });
    return () => {
      live = false;
    };
  }, [n]);
  const retry = useCallback(() => {
    setState({ status: "loading" });
    setN((v) => v + 1);
  }, []);
  return { ...state, retry };
}

// A path with an encoded query; null and undefined values are left out.
export function buildUrl(path: string, query: Record<string, string | null | undefined> = {}): string {
  const qs = Object.entries(query)
    .filter((e): e is [string, string] => typeof e[1] === "string")
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("&");
  return qs ? `${path}?${qs}` : path;
}

// The URL of a page with the demo business id of the current URL kept (AD-R2-7). For event handlers; for an `href`
// use buildUrl with NavLink or useBizHref.
export function pageUrl(path: string, query: Record<string, string | null | undefined> = {}): string {
  return withBiz(buildUrl(path, query));
}

// `path` with `biz` of the current URL added once the page is mounted, so the server render and the first client render
// match. Use it for `href`s on the demo path (AD-R2-7).
export function useBizHref(path: string): string {
  const [href, setHref] = useState(path);
  useEffect(() => setHref(withBiz(path)), [path]);
  return href;
}
