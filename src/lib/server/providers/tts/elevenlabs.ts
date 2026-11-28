import "server-only";
import type { TtsProvider, TtsRole } from "../../../types";
import { ProviderError } from "../../timeout";

// ElevenLabs TTS adapter (spec 2.6). Default model `eleven_flash_v2_5` is the spec 2.8 value. Endpoint,
// header, request and response shape are from general knowledge of the ElevenLabs API: not checked against
// provider docs (docs host blocked at build time, B-4).

export const ELEVENLABS_TTS_DEFAULT_MODEL = "eleven_flash_v2_5";

// A role with no voice id in ELEVENLABS_VOICE_IDS: POST /api/tts returns 409 and the client uses browser
// speech. Nothing failed, so it is not logged as `provider_fallback` (spec 2.8, architecture AD-7).
export class NoVoiceForRoleError extends Error {
  constructor(readonly role: TtsRole) {
    super(`No ElevenLabs voice id for role ${role}.`);
    this.name = "NoVoiceForRoleError";
  }
}

export function createElevenLabsTts(opts: {
  apiKey: string;
  model: string;
  voiceIds: Partial<Record<TtsRole, string>>;
}): TtsProvider {
  return {
    name: "elevenlabs",
    async synthesize(input, signal) {
      const voiceId = opts.voiceIds[input.role];
      if (!voiceId) throw new NoVoiceForRoleError(input.role);
      const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "audio/mpeg", "xi-api-key": opts.apiKey },
        body: JSON.stringify({ text: input.text, model_id: opts.model }),
        signal,
      });
      if (!res.ok) throw new ProviderError("http_status", `ElevenLabs returned HTTP ${res.status}.`);
      const audio = Buffer.from(await res.arrayBuffer());
      if (audio.length === 0) throw new ProviderError("invalid_json", "ElevenLabs response has no audio.");
      return { audio, mime: res.headers.get("content-type") ?? "audio/mpeg" };
    },
  };
}
