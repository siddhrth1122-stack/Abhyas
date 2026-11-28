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
export function logProviderFallback(kind: FallbackKind, provider: string, reason: FallbackReason, ms: number): void {
  log("warn", "provider_fallback", { kind, provider, reason, ms: Math.round(ms) });
}
