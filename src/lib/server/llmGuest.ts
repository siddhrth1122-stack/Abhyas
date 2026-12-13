import "server-only";
import { z } from "zod";
import type { LlmProvider } from "../types";
import { buildGuestPrompt, type GuestPromptInput } from "./prompts/guest";
import { fallbackReason, logProviderFallback, ProviderError, withTimeout, type FallbackReason } from "./timeout";

// Keyed guest reply (spec 5.1, D-34): builds the prompt, calls the LLM with the 8 s timeout (D-21, 4.4),
// validates with zod and applies the D-34 guard. Every failure is logged as `provider_fallback` kind
// `llm_guest` here (spec 2.6: by the caller of the adapter).

export const GUEST_TIMEOUT_MS = 8000;
export const MAX_REPLY_WORDS = 25; // reply_roman must have fewer than 25 words

const GuestReplyOut = z.object({
  reply_roman: z.string().min(1),
  reply_devanagari: z.string().nullable(),
  reply_english: z.string().nullable().optional(), // OQ-71: English translation for a customer-language call
  kind: z.enum(["pushback", "escalate", "insist", "accept", "unhappy_close", "other"]),
});

export type GuestReplyKind = z.infer<typeof GuestReplyOut>["kind"];
export type GuestReplyOk = { text: string; deva: string | null; english: string | null; kind: GuestReplyKind };

export function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export async function llmGuestReply(
  llm: LlmProvider,
  input: GuestPromptInput,
): Promise<{ ok: true; reply: GuestReplyOk } | { ok: false; reason: FallbackReason }> {
  const started = Date.now();
  try {
    const prompt = buildGuestPrompt(input);
    const raw = await withTimeout((signal) => llm.completeJson(prompt, signal), GUEST_TIMEOUT_MS);
    const parsed = GuestReplyOut.safeParse(raw);
    if (!parsed.success) throw new ProviderError("invalid_json", "Guest reply does not match the schema.");
    const out = parsed.data;
    if (wordCount(out.reply_roman) >= MAX_REPLY_WORDS) throw new ProviderError("invalid_json", "Guest reply is too long.");
    // D-34: `accept` before the persona's required pushbacks are done (AD-6).
    if (out.kind === "accept" && input.state.pushbacksDone < input.persona.pushbacks) {
      throw new ProviderError("guard", "Guest accepted before the required pushbacks.");
    }
    return { ok: true, reply: { text: out.reply_roman.trim(), deva: input.customerLang ? null : out.reply_devanagari, english: input.customerLang ? out.reply_english?.trim() || null : null, kind: out.kind } }; // WP-O: no Devanagari field for a customer language
  } catch (err) {
    const reason = fallbackReason(err);
    logProviderFallback("llm_guest", llm.name, reason, Date.now() - started);
    return { ok: false, reason };
  }
}
