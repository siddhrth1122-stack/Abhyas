import "server-only";
import type { SttProvider } from "../../../types";
import { audioFile, readJson, textField } from "./common";

// Sarvam STT adapter (spec 2.6). Default model `saarika:v2.5` is the spec 2.8 value. Endpoint, header,
// request and response shape are from general knowledge of the Sarvam API: not checked against provider docs
// (docs host blocked at build time, B-4). The API gives no transcript confidence, so it is null.

// WP-O (RA2-5): `language_code` accepts ta-IN, te-IN, mr-IN and bn-IN as well as hi-IN and en-IN, checked against
// https://docs.sarvam.ai/api-reference-docs/speech-to-text/transcribe (the codes are passed through unchanged).
const URL = "https://api.sarvam.ai/speech-to-text";
export const SARVAM_STT_DEFAULT_MODEL = "saarika:v2.5";

export function createSarvamStt(opts: { apiKey: string; model: string }): SttProvider {
  return {
    name: "sarvam",
    async transcribe(input, signal) {
      const form = new FormData();
      form.append("file", audioFile(input.audio, input.mime));
      form.append("model", opts.model);
      form.append("language_code", input.lang);
      const res = await fetch(URL, { method: "POST", headers: { "api-subscription-key": opts.apiKey }, body: form, signal });
      const body = await readJson(res, "Sarvam");
      return { text: textField(body, "transcript", "Sarvam"), confidence: null };
    },
  };
}
