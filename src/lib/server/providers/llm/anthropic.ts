import "server-only";
import type { LlmProvider } from "../../../types";
import { log } from "../../log";
import { ProviderError } from "../../timeout";

// Anthropic LLM adapter (spec 2.6): Messages API with one tool whose `input_schema` is the schema; the tool
// input is the result. The current Claude models reject `tool_choice` of type "tool" or "any" (live HTTP 400),
// so the tool is offered with `tool_choice` auto, the system prompt tells the model to call it, and JSON in a
// text block is accepted when the model answers in text instead.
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
          system: `${input.system}\n\nAnswer by calling the ${input.schemaName} tool once. Write no other text.`,
          messages: [{ role: "user", content: input.user }],
          tools: [{ name: input.schemaName, description: "Return the result as JSON.", input_schema: input.schema }],
          tool_choice: { type: "auto" },
        }),
        signal,
      });
      if (!res.ok) {
        // Diagnostic: the HTTP status, Anthropic's error type and a short sanitised error message, to find why
        // a live call is rejected. Temporary: remove the message once the cause is fixed (D-24).
        let errorType: string | undefined;
        let errorMessage: string | undefined;
        try {
          const err = (await res.json()) as { error?: { type?: unknown; message?: unknown } };
          const t = err?.error?.type;
          errorType = typeof t === "string" && /^[a-z_]{1,64}$/.test(t) ? t : "other";
          const m = err?.error?.message;
          if (typeof m === "string") errorMessage = m.replace(/[^A-Za-z0-9 .,:;_'"\-\[\]()/<>=]/g, "?").slice(0, 240);
        } catch {
          // no JSON body
        }
        log("warn", "provider_http_error", { provider: "anthropic", status: res.status, errorType, errorMessage });
        throw new ProviderError("http_status", `Anthropic returned HTTP ${res.status}.`);
      }
      let body: unknown;
      try {
        body = await res.json();
      } catch {
        throw new ProviderError("invalid_json", "Anthropic response is not JSON.");
      }
      const content = (body as { content?: { type?: string; name?: string; input?: unknown; text?: string }[] })?.content;
      const blocks = Array.isArray(content) ? content : [];
      const tool = blocks.find((c) => c?.type === "tool_use" && c?.name === input.schemaName);
      if (tool && tool.input !== undefined) return tool.input;
      // Fallback: JSON written as text (from the first "{" to the last "}").
      const text = blocks.filter((c) => c?.type === "text" && typeof c.text === "string").map((c) => c.text).join("\n");
      const a = text.indexOf("{");
      const b = text.lastIndexOf("}");
      if (a >= 0 && b > a) {
        try {
          return JSON.parse(text.slice(a, b + 1));
        } catch {
          // fall through
        }
      }
      throw new ProviderError("invalid_json", "Anthropic response has no tool input.");
    },
  };
}
