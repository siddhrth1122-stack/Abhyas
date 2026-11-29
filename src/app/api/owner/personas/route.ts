import { z } from "zod";
import { getLlmProvider } from "@/lib/server/config";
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

function error(status: number, code: string, message: string) {
  return Response.json({ error: { code, message } }, { status });
}

export async function POST(request: Request) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return error(400, "bad_request", "Body must be JSON.");
  }
  const parsed = Body.safeParse(json);
  if (!parsed.success) return error(400, "bad_request", "Invalid personas request.");

  const llm = getLlmProvider();
  if (llm === null) return error(409, "key_not_set", "The LLM is not active.");

  const started = Date.now();
  try {
    const prompt = buildPersonasPrompt(parsed.data.draft);
    const raw = await withTimeout((signal) => llm.completeJson(prompt, signal), PERSONAS_TIMEOUT_MS);
    const out = PersonasOut.safeParse(raw);
    if (!out.success) throw new ProviderError("invalid_json", "Personas output does not pass the checks.");
    return Response.json({ personas: toPersonaDrafts(out.data) });
  } catch (err) {
    const reason = fallbackReason(err);
    logProviderFallback("llm_personas", llm.name, reason, Date.now() - started);
    if (reason === "timeout") return error(504, "provider_timeout", "The LLM timed out.");
    return error(502, "provider_failed", "The personas could not be used.");
  }
}
