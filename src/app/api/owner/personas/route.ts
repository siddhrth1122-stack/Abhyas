import { z } from "zod";
import { getLlmProvider } from "@/lib/server/config";
import { errorResponse, route } from "@/lib/server/http";
import { log } from "@/lib/server/log";
import { checkPaid } from "@/lib/server/rateLimit";
import { DraftSchema } from "@/lib/server/prompts/extraction";
import { buildPersonasPrompt, PersonasOut, toPersonaDrafts } from "@/lib/server/prompts/personas";
import { fallbackReason, logProviderFallback, ProviderError, withTimeout } from "@/lib/server/timeout";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 35;

// POST /api/owner/personas (spec 2.9, 5.4, D-21; arch 5.2, AD-5). Returns exactly 3 PersonaDrafts, easy,
// medium, hard. 409 when the LLM is inactive, 30 s timeout (504), any other failure or a failed server check
// 502. Failures are logged as `provider_fallback` kind `llm_personas`.

const PERSONAS_TIMEOUT_MS = 30000;

const Body = z.object({ draft: DraftSchema.refine((d) => JSON.stringify(d).length <= 100_000) });

export const POST = route(
  async ({ ctx, request, ip, now }) => {
    let json: unknown;
    try {
      json = await request.json();
    } catch {
      return errorResponse(400, "bad_request", "Body must be JSON.");
    }
    const parsed = Body.safeParse(json);
    if (!parsed.success) return errorResponse(400, "bad_request", "Invalid personas request.");

    // R2-9.1: the AI limit counts once validation passes, whether or not the LLM is then called.
    const limit = await checkPaid("ai", ip, ctx.businessId, now);
    if (!limit.ok) {
      log("warn", "rate_limited", { kind: limit.kind });
      return errorResponse(429, "rate_limited", "Too many requests. Please wait a minute.");
    }
    // Prompts name the business type (AC-30, architecture R2-23.4).
    const business = { type: ctx.business.type, customTypeName: ctx.business.customTypeName };

    const llm = getLlmProvider();
    if (llm === null) return errorResponse(409, "key_not_set", "The LLM is not active.");

    const started = Date.now();
    try {
      const prompt = buildPersonasPrompt(parsed.data.draft, business);
      const raw = await withTimeout((signal) => llm.completeJson(prompt, signal), PERSONAS_TIMEOUT_MS);
      const out = PersonasOut.safeParse(raw);
      if (!out.success) throw new ProviderError("invalid_json", "Personas output does not pass the checks.");
      return Response.json({ personas: toPersonaDrafts(out.data) });
    } catch (err) {
      const reason = fallbackReason(err);
      logProviderFallback("llm_personas", llm.name, reason, Date.now() - started);
      if (reason === "timeout") return errorResponse(504, "provider_timeout", "The LLM timed out.");
      return errorResponse(502, "provider_failed", "The personas could not be used.");
    }
  },
  { context: { demo: "yes", owner: "yes", staffMode: "no", staff: "no" } },
);
