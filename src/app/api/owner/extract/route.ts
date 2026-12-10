import { z } from "zod";
import { getLlmProvider } from "@/lib/server/config";
import { errorResponse, route } from "@/lib/server/http";
import { log } from "@/lib/server/log";
import { checkPaid } from "@/lib/server/rateLimit";
import {
  buildExtractionPrompt,
  changesReadBack,
  DraftOut,
  DraftSchema,
  fullReadBack,
  toDraft,
} from "@/lib/server/prompts/extraction";
import { fallbackReason, logProviderFallback, ProviderError, withTimeout } from "@/lib/server/timeout";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 35;

// POST /api/owner/extract (spec 2.9, 5.3, 4.13, D-21; arch 5.2, AD-5). 409 when the LLM is inactive, 30 s
// timeout (504), any other failure or invalid output 502. Failures are logged as `provider_fallback` kind
// `llm_extract`. `readBack` is the full read-back (4.13 step 4), or the changes-only read-back after a
// correction that changed something (4.13 step 5).

const EXTRACT_TIMEOUT_MS = 30000;

const Body = z.object({
  transcript: z.string().max(10000),
  lang: z.enum(["hi", "hinglish", "en"]),
  previousDraft: DraftSchema.nullable().refine((d) => d === null || JSON.stringify(d).length <= 100_000),
  correction: z.string().max(10000).nullable(),
});

export const POST = route(
  async ({ ctx, request, ip, now }) => {
    let json: unknown;
    try {
      json = await request.json();
    } catch {
      return errorResponse(400, "bad_request", "Body must be JSON.");
    }
    const parsed = Body.safeParse(json);
    if (!parsed.success) return errorResponse(400, "bad_request", "Invalid extraction request.");
    const input = parsed.data;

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
      const prompt = buildExtractionPrompt({ ...input, business });
      const raw = await withTimeout((signal) => llm.completeJson(prompt, signal), EXTRACT_TIMEOUT_MS);
      const out = DraftOut.safeParse(raw);
      if (!out.success) throw new ProviderError("invalid_json", "Extraction output does not match the schema.");
      const { draft, changes, unclear } = toDraft(out.data);
      const correcting = input.previousDraft !== null && input.correction !== null;
      const readBack = correcting && changes.length > 0 ? changesReadBack(changes, input.lang) : fullReadBack(draft, input.lang);
      return Response.json({ draft, readBack, changes, unclear });
    } catch (err) {
      const reason = fallbackReason(err);
      logProviderFallback("llm_extract", llm.name, reason, Date.now() - started);
      if (reason === "timeout") return errorResponse(504, "provider_timeout", "The LLM timed out.");
      return errorResponse(502, "provider_failed", "The extraction could not be used.");
    }
  },
  { context: { demo: "yes", owner: "yes", staffMode: "no", staff: "no" } },
);
