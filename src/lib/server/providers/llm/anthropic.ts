import "server-only";
import type { LlmProvider } from "../../../types";
import { log } from "../../log";
import { ProviderError } from "../../timeout";

// Anthropic LLM adapter (spec 2.6): Messages API with one tool whose `input_schema` is the schema and
// `tool_choice` forcing that tool; the tool input is the result.
// Endpoint, headers, version and response shape are from general knowledge of the Anthropic API: not
// checked against provider docs (docs host blocked at build time, B-4).

const URL = "https://api.anthropic.com/v1/messages";
const VERSION = "2023-06-01";
const MAX_TOKENS = 4096;

export function createAnthropicLlm(opts: { apiKey: string; model: string }): LlmProvider {
  return {
    name: "anthropic",
    model: opts.model,
    async completeJson(input, signal) {
      const res = await fetch(URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": opts.apiKey, "anthropic-version": VERSION },
        body: JSON.stringify({
          model: opts.model,
          max_tokens: MAX_TOKENS,
          system: input.system,
          messages: [{ role: "user", content: input.user }],
          tools: [{ name: input.schemaName, description: "Return the result as JSON.", input_schema: input.schema }],
          tool_choice: { type: "tool", name: input.schemaName },
        }),
        signal,
      });
      if (!res.ok) {
        // Diagnostic: the HTTP status and Anthropic's error type only, never the message text (D-24).
        let errorType: string | undefined;
        try {
          const err = (await res.json()) as { error?: { type?: unknown } };
          if (typeof err?.error?.type === "string") errorType = err.error.type;
        } catch {
          // no JSON body
        }
        log("warn", "provider_http_error", { provider: "anthropic", status: res.status, errorType });
        throw new ProviderError("http_status", `Anthropic returned HTTP ${res.status}.`);
      }
      let body: unknown;
      try {
        body = await res.json();
      } catch {
        throw new ProviderError("invalid_json", "Anthropic response is not JSON.");
      }
      const content = (body as { content?: { type?: string; name?: string; input?: unknown }[] })?.content;
      const tool = Array.isArray(content)
        ? content.find((c) => c?.type === "tool_use" && c?.name === input.schemaName)
        : undefined;
      if (!tool || tool.input === undefined) throw new ProviderError("invalid_json", "Anthropic response has no tool input.");
      return tool.input;
    },
  };
}
