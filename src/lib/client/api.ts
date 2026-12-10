// Fetch helpers with timeouts (spec 2.3). A non-2xx status, invalid JSON, a network error or the timeout
// rejects with an Error whose message says which.
import type { Attempt } from "../types";

// Client abort for scoring calls (spec 4.4: 9,000 ms client).
export const SCORING_CLIENT_TIMEOUT_MS = 9000;

// Demo path (architecture AD-R2-7, R2-21): every API call carries `biz` from the page URL when the page has one.
export function withBiz(url: string): string {
  if (typeof window === "undefined") return url;
  const biz = new URLSearchParams(window.location.search).get("biz");
  if (biz === null || /[?&]biz=/.test(url)) return url;
  return `${url}${url.includes("?") ? "&" : "?"}biz=${encodeURIComponent(biz)}`;
}

async function requestJson<T>(url: string, init: RequestInit, timeoutMs: number): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(withBiz(url), { ...init, signal: ctrl.signal });
    if (!res.ok) throw new Error(`http_${res.status}`);
    return (await res.json()) as T;
  } catch (err) {
    if (ctrl.signal.aborted) throw new Error("timeout");
    throw err instanceof Error ? err : new Error(String(err));
  } finally {
    clearTimeout(timer);
  }
}

export function getJson<T>(url: string, timeoutMs = 10000): Promise<T> {
  return requestJson<T>(url, {}, timeoutMs);
}

export function postJson<T>(url: string, body: unknown, timeoutMs = 10000): Promise<T> {
  return requestJson<T>(
    url,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) },
    timeoutMs,
  );
}

// POST /api/attempts request body (spec 2.9).
export type AttemptInput = Omit<Attempt, "id" | "result" | "feedback" | "scoringSource">;

export function saveAttempt(input: AttemptInput): Promise<{ attempt: Attempt; feedbackTts: string | null }> {
  return postJson<{ attempt: Attempt; feedbackTts: string | null }>("/api/attempts", input, SCORING_CLIENT_TIMEOUT_MS);
}
