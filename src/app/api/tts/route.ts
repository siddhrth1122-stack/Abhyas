import { z } from "zod";
import { getConfig, getTtsProvider } from "@/lib/server/config";
import { errorResponse, route } from "@/lib/server/http";
import { log } from "@/lib/server/log";
import { NoVoiceForRoleError } from "@/lib/server/providers/tts/elevenlabs";
import { checkPaid } from "@/lib/server/rateLimit";
import { fallbackReason, logProviderFallback, TimeoutError, withTimeout } from "@/lib/server/timeout";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 15;

// POST /api/tts (spec 2.9, D-21; architecture 5.2, AD-7, R2-8.2). Returns the audio bytes with the provider's
// Content-Type. Every adapter failure or timeout logs `provider_fallback` kind tts; the client speaks the same
// line in browser voice. A role with no ElevenLabs voice id gives 409 and is not logged (AD-7).

const TTS_TIMEOUT_MS = 8000;

const CUSTOMER_CODES: readonly string[] = ["ta-IN", "te-IN", "mr-IN", "bn-IN", "kn-IN", "pa-IN", "gu-IN", "ml-IN", "od-IN"]; // WP-O: spec 5.9, AS-4

const Body = z.object({
  text: z.string().trim().min(1).max(1000),
  lang: z.enum(["hi-IN", "en-IN", "ta-IN", "te-IN", "mr-IN", "bn-IN", "kn-IN", "pa-IN", "gu-IN", "ml-IN", "od-IN"]),
  role: z.enum(["app", "coach", "guest_male", "guest_female", "guest_en"]),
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
    if (!parsed.success) return errorResponse(400, "bad_request", "Invalid TTS request.");
    // WP-O: the four customer-language codes only when Sarvam STT, Sarvam TTS and the LLM are all active (R2-8.2).
    if (CUSTOMER_CODES.includes(parsed.data.lang) && !getConfig().features.customerLanguages) {
      return errorResponse(400, "bad_request", "Customer languages are not active.");
    }

    // R2-9.1: counted once validation passes, whether or not a provider is then called.
    const limit = await checkPaid("speech", ip, ctx.businessId, now);
    if (!limit.ok) {
      log("warn", "rate_limited", { kind: limit.kind });
      return errorResponse(429, "rate_limited", "Too many requests. Please wait a minute.");
    }

    const tts = getTtsProvider();
    if (tts === null) return errorResponse(409, "key_not_set", "Premium TTS is not active.");

    const started = performance.now();
    try {
      const out = await withTimeout((signal) => tts.synthesize(parsed.data, signal), TTS_TIMEOUT_MS);
      return new Response(new Uint8Array(out.audio), { status: 200, headers: { "Content-Type": out.mime } });
    } catch (err) {
      if (err instanceof NoVoiceForRoleError) return errorResponse(409, "key_not_set", "No voice is set for this role.");
      logProviderFallback("tts", tts.name, fallbackReason(err), performance.now() - started, err);
      if (err instanceof TimeoutError) return errorResponse(504, "provider_timeout", "Text-to-speech timed out.");
      return errorResponse(502, "provider_failed", "Text-to-speech failed.");
    }
  },
  { context: { demo: "yes", owner: "yes", staffMode: "yes", staff: "yes" } },
);
