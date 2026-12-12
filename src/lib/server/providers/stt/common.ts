import "server-only";
import { ProviderError } from "../../timeout";

// Shared helpers for the multipart STT adapters.

// File name with an extension that matches the recorded type (webm or ogg), for providers that read it.
export function audioFile(audio: Buffer, mime: string): File {
  const ext = mime.includes("ogg") ? "ogg" : mime.includes("mp4") ? "m4a" : "webm";
  return new File([new Uint8Array(audio)], `turn.${ext}`, { type: mime });
}

export async function readJson(res: Response, provider: string): Promise<unknown> {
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
