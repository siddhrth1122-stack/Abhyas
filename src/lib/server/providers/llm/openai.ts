import "server-only";
import type { LlmProvider } from "../../../types";
import { ProviderError } from "../../timeout";

// OpenAI LLM adapter (spec 2.6): Chat Completions with structured output (`json_schema`, strict).
// Endpoint, headers and response shape are from general knowledge of the OpenAI API: not checked against
// provider docs (docs host blocked at build time, B-4).

const URL = "https://api.openai.com/v1/chat/completions";

export function createOpenAiLlm(opts: { apiKey: string; model: string }): LlmProvider {
  return {
    name: "openai",
    model: opts.model,
    async completeJson(input, signal) {
      const res = await fetch(URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${opts.apiKey}` },
        body: JSON.stringify({
          model: opts.model,
          messages: [
            { role: "system", content: input.system },
            { role: "user", content: input.user },
          ],
          response_format: {
            type: "json_schema",
            json_schema: { name: input.schemaName, strict: true, schema: input.schema },
          },
        }),
        signal,
      });
      if (!res.ok) throw new ProviderError("http_status", `OpenAI returned HTTP ${res.status}.`);
      let body: unknown;
      try {
        body = await res.json();
      } catch {
        throw new ProviderError("invalid_json", "OpenAI response is not JSON.");
      }
      const content = (body as { choices?: { message?: { content?: unknown } }[] })?.choices?.[0]?.message?.content;
      if (typeof content !== "string") throw new ProviderError("invalid_json", "OpenAI response has no content.");
      try {
        return JSON.parse(content) as unknown;
      } catch {
        throw new ProviderError("invalid_json", "OpenAI content is not JSON.");
      }
    },
  };
}
