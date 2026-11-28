import "server-only";
import type { SttProvider } from "../../../types";
import { audioFile, readJson, textField } from "./common";

// ElevenLabs STT adapter (spec 2.6). Default model `scribe_v1` is the spec 2.8 value. Endpoint, header,
// request and response shape, and the language codes "hi" and "en", are from general knowledge of the
// ElevenLabs API: not checked against provider docs (docs host blocked at build time, B-4). The API gives no
// transcript confidence, so it is null.

const URL = "https://api.elevenlabs.io/v1/speech-to-text";
export const ELEVENLABS_STT_DEFAULT_MODEL = "scribe_v1";

export function createElevenLabsStt(opts: { apiKey: string; model: string }): SttProvider {
  return {
    name: "elevenlabs",
    async transcribe(input, signal) {
      const form = new FormData();
      form.append("file", audioFile(input.audio, input.mime));
      form.append("model_id", opts.model);
      form.append("language_code", input.lang === "hi-IN" ? "hi" : "en");
      const res = await fetch(URL, { method: "POST", headers: { "xi-api-key": opts.apiKey }, body: form, signal });
      const body = await readJson(res, "ElevenLabs");
      return { text: textField(body, "text", "ElevenLabs"), confidence: null };
    },
  };
}
