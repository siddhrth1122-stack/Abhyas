import "server-only";
import type { TtsProvider, TtsRole } from "../../../types";
import { ProviderError } from "../../timeout";

// Sarvam TTS adapter (spec 2.6). Default model `bulbul:v3` and the default speakers are valid for it (live HTTP 400: `bulbul:v2` is deprecated;
// spec-clarifications section 16 amends the spec 2.8 defaults).
// Endpoint, header, request and response shape are from general knowledge of the Sarvam API: not checked
// against provider docs (docs host blocked at build time, B-4). A rejected model or speaker makes the call
// fail, and the client uses browser speech.

// WP-O (RA2-5): ta-IN, te-IN, mr-IN and bn-IN are accepted by bulbul:v3 (and v4-flash), checked against
// https://docs.sarvam.ai/api-reference-docs/text-to-speech/convert . That page lists one speaker set per model, not per
// language, so the same role speakers are used for every language (codes passed through unchanged).
const URL = "https://api.sarvam.ai/text-to-speech";
export const SARVAM_TTS_DEFAULT_MODEL = "bulbul:v3";

export function createSarvamTts(opts: { apiKey: string; model: string; speakers: Record<TtsRole, string> }): TtsProvider {
  return {
    name: "sarvam",
    async synthesize(input, signal) {
      const res = await fetch(URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "api-subscription-key": opts.apiKey },
        body: JSON.stringify({
          text: input.text,
          target_language_code: input.lang,
          speaker: opts.speakers[input.role],
          model: opts.model,
        }),
        signal,
      });
      if (!res.ok) throw new ProviderError("http_status", `Sarvam returned HTTP ${res.status}.`, res.status);
      let body: unknown;
      try {
        body = await res.json();
      } catch {
        throw new ProviderError("invalid_json", "Sarvam response is not JSON.");
      }
      const audios = (body as { audios?: unknown })?.audios;
      const first = Array.isArray(audios) ? audios[0] : undefined;
      if (typeof first !== "string" || first === "") throw new ProviderError("invalid_json", "Sarvam response has no audio.");
      return { audio: Buffer.from(first, "base64"), mime: "audio/wav" };
    },
  };
}
