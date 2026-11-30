import "server-only";
import { log } from "../../log";
import { ProviderError } from "../../timeout";

// Shared helpers for the multipart STT adapters.

// File name with an extension that matches the recorded type (webm or ogg), for providers that read it.
export function audioFile(audio: Buffer, mime: string): File {
  const ext = mime.includes("ogg") ? "ogg" : "webm";
  return new File([new Uint8Array(audio)], `turn.${ext}`, { type: mime });
}

// Temporary diagnostic: logs the HTTP status and a short sanitised provider error message when a provider
// rejects a request, to find why a live call fails. Remove the message once the cause is fixed (D-24).
export async function logRejection(res: Response, provider: string): Promise<void> {
  let errorMessage: string | undefined;
  try {
    const b = (await res.clone().json()) as Record<string, unknown> & { error?: { message?: unknown } };
    const raw = b?.error?.message ?? b?.message ?? b?.detail ?? b?.error;
    const text = typeof raw === "string" ? raw : JSON.stringify(raw ?? "");
    errorMessage = text.replace(/[^A-Za-z0-9 .,:;_'"\-\[\]()/<>=]/g, "?").slice(0, 300);
  } catch {
    // no JSON body
  }
  log("warn", "provider_http_error", { provider, status: res.status, errorMessage });
}

export async function readJson(res: Response, provider: string): Promise<unknown> {
  if (!res.ok) await logRejection(res, provider);
  if (!res.ok) throw new ProviderError("http_status", `${provider} returned HTTP ${res.status}.`, res.status);
  try {
    return await res.json();
  } catch {
    throw new ProviderError("invalid_json", `${provider} response is not JSON.`);
  }
}

export function textField(body: unknown, field: string, provider: string): string {
  const v = (body as Record<string, unknown> | null)?.[field];
  if (typeof v !== "string") throw new ProviderError("invalid_json", `${provider} response has no ${field}.`);
  return v.trim();
}
