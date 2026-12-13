import { z } from "zod";
import { getConfig, getSttProvider } from "@/lib/server/config";
import { errorResponse, route } from "@/lib/server/http";
import { log } from "@/lib/server/log";
import { checkPaid } from "@/lib/server/rateLimit";
import { fallbackReason, logProviderFallback, TimeoutError, withTimeout } from "@/lib/server/timeout";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 15;

// POST /api/stt (spec 2.9, D-27, D-21; architecture 5.2, R2-8.2). Multipart `audio` (webm or ogg) and `lang`.
// Every adapter failure or timeout logs `provider_fallback` kind stt; the client keeps the browser transcript.
// The audio stays in memory: it is never written to disk or the database (S-9, AC-21).

const STT_TIMEOUT_MS = 8000;

const Lang = z.enum(["hi-IN", "en-IN", "ta-IN", "te-IN", "mr-IN", "bn-IN", "kn-IN", "pa-IN", "gu-IN", "ml-IN", "od-IN"]);
const CUSTOMER_CODES: readonly string[] = ["ta-IN", "te-IN", "mr-IN", "bn-IN", "kn-IN", "pa-IN", "gu-IN", "ml-IN", "od-IN"]; // WP-O: spec 5.9, AS-4

export const POST = route(
  async ({ ctx, request, ip, now }) => {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return errorResponse(400, "bad_request", "Body must be multipart form data.");
    }
    const audio = form.get("audio");
    const lang = Lang.safeParse(form.get("lang"));
    if (!(audio instanceof Blob) || audio.size === 0 || audio.size > 1_000_000 || !lang.success) return errorResponse(400, "bad_request", "Invalid STT request.");
    // Without parameters: Sarvam rejects "audio/webm;codecs=opus" but accepts the same bytes as "audio/webm".
    // WP-O: the four customer-language codes only when Sarvam STT, Sarvam TTS and the LLM are all active (R2-8.2).
    if (CUSTOMER_CODES.includes(lang.data) && !getConfig().features.customerLanguages) return errorResponse(400, "bad_request", "Customer languages are not active.");
    const mime = audio.type.toLowerCase().split(";")[0].trim();
    if (!/^(audio|video)\/(webm|ogg|mp4)\b/.test(mime)) return errorResponse(400, "bad_request", "Audio must be webm, ogg or mp4.");

    // R2-9.1: counted once validation passes, whether or not a provider is then called.
    const limit = await checkPaid("speech", ip, ctx.businessId, now);
    if (!limit.ok) {
      log("warn", "rate_limited", { kind: limit.kind });
      return errorResponse(429, "rate_limited", "Too many requests. Please wait a minute.");
    }

    const stt = getSttProvider();
    if (stt === null) return errorResponse(409, "key_not_set", "Premium STT is not active.");

    const buffer = Buffer.from(await audio.arrayBuffer());
    const started = performance.now();
    try {
      const out = await withTimeout((signal) => stt.transcribe({ audio: buffer, mime, lang: lang.data }, signal), STT_TIMEOUT_MS);
      return Response.json({ text: out.text, confidence: out.confidence, source: stt.name });
    } catch (err) {
      logProviderFallback("stt", stt.name, fallbackReason(err), performance.now() - started, err);
      if (err instanceof TimeoutError) return errorResponse(504, "provider_timeout", "Speech-to-text timed out.");
      return errorResponse(502, "provider_failed", "Speech-to-text failed.");
    }
  },
  { context: { demo: "yes", owner: "yes", staffMode: "yes", staff: "yes" } },
);
