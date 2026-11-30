import "server-only";
import { log } from "./log";

// withTimeout helper (spec 2.6) and `provider_fallback` logging (spec 2.10).

export class TimeoutError extends Error {
  constructor(readonly ms: number) {
    super(`Timed out after ${ms} ms.`);
    this.name = "TimeoutError";
  }
}

// A provider failure with one of the 2.10 reasons other than `timeout`.
export type FailureReason = "http_status" | "invalid_json" | "guard";

export class ProviderError extends Error {
  constructor(
    readonly reason: FailureReason,
    message: string,
    readonly httpStatus?: number, // PM-86: the provider's non-2xx status
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

// Creates an AbortController, aborts at `ms` and rejects with TimeoutError (spec 2.6).
export function withTimeout<T>(fn: (signal: AbortSignal) => Promise<T>, ms: number): Promise<T> {
  const ctrl = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new TimeoutError(ms)); // settles first, so the abort below cannot win the race
      ctrl.abort();
    }, ms);
  });
  return Promise.race([fn(ctrl.signal), timeout]).finally(() => clearTimeout(timer));
}

export type FallbackKind = "stt" | "tts" | "llm_guest" | "llm_scoring" | "llm_extract" | "llm_personas";
export type FallbackReason = "timeout" | FailureReason;

// Any other error (for example a network error from fetch) counts as `http_status`.
export function fallbackReason(err: unknown): FallbackReason {
  if (err instanceof TimeoutError) return "timeout";
  if (err instanceof ProviderError) return err.reason;
  return "http_status";
}

// Logged by the caller of an adapter on every failure or timeout (spec 2.6). Never logs the error text,
// which can hold provider response content (D-24).
// PM-86: with `err`, adds `httpStatus` (number or null) and `errorType` (http, network, timeout, invalid_json, guard).
export function logProviderFallback(kind: FallbackKind, provider: string, reason: FallbackReason, ms: number, err?: unknown): void {
  const extra: Record<string, unknown> = {};
  if (err !== undefined) {
    if (err instanceof TimeoutError) Object.assign(extra, { httpStatus: null, errorType: "timeout" });
    else if (err instanceof ProviderError && err.httpStatus !== undefined) Object.assign(extra, { httpStatus: err.httpStatus, errorType: "http" });
    else if (err instanceof ProviderError) Object.assign(extra, { httpStatus: null, errorType: err.reason });
    else Object.assign(extra, { httpStatus: null, errorType: "network" });
  }
  log("warn", "provider_fallback", { kind, provider, reason, ms: Math.round(ms), ...extra });
}
