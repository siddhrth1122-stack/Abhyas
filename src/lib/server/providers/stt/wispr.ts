import "server-only";
import type { SttProvider } from "../../../types";
import { ProviderError } from "../../timeout";

// Wispr STT adapter: STAND-IN ONLY (D-44, spec T17, PM-19).
// The official Wispr docs (api-docs.wisprflow.ai) could not be reached at build time, so no endpoint,
// authentication, request or response format, language code or model is written here. This stand-in rejects
// at once and makes no network request. POST /api/stt then returns 502 `provider_failed` and logs
// `provider_fallback` (kind stt, provider wispr, reason http_status), and the client keeps the browser
// transcript (D-27). The real adapter must be written from the official Wispr docs, citing the docs page here.

export function createWisprStt(): SttProvider {
  return {
    name: "wispr",
    async transcribe() {
      throw new ProviderError("http_status", "The Wispr adapter is not built: official Wispr docs not reached.");
    },
  };
}
