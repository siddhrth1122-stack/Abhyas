import "server-only";
import type { SttProvider } from "../../../types";
import { audioFile, readJson, textField } from "./common";

// OpenAI STT adapter (spec 2.6). Default model `gpt-4o-mini-transcribe` is the spec 2.8 value. Endpoint,
// header, request and response shape, and the language codes "hi" and "en", are from general knowledge of the
// OpenAI API: not checked against provider docs (docs host blocked at build time, B-4). Confidence is null.

const URL = "https://api.openai.com/v1/audio/transcriptions";
export const OPENAI_STT_DEFAULT_MODEL = "gpt-4o-mini-transcribe";

export function createOpenAiStt(opts: { apiKey: string; model: string }): SttProvider {
  return {
    name: "openai",
    async transcribe(input, signal) {
      const form = new FormData();
      form.append("file", audioFile(input.audio, input.mime));
      form.append("model", opts.model);
      form.append("language", input.lang === "hi-IN" ? "hi" : "en");
      form.append("response_format", "json");
      const res = await fetch(URL, { method: "POST", headers: { Authorization: `Bearer ${opts.apiKey}` }, body: form, signal });
      const body = await readJson(res, "OpenAI");
      return { text: textField(body, "text", "OpenAI"), confidence: null };
    },
  };
}
