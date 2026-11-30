import { z } from "zod";
import { getTtsProvider } from "../../../lib/server/config";
import { NoVoiceForRoleError } from "../../../lib/server/providers/tts/elevenlabs";
import { fallbackReason, logProviderFallback, TimeoutError, withTimeout } from "../../../lib/server/timeout";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 15;

// POST /api/tts (spec 2.9, D-21; architecture 5.2, AD-7). Returns the audio bytes with the provider's
// Content-Type. Every adapter failure or timeout logs `provider_fallback` kind tts; the client speaks the same
// line in browser voice. A role with no ElevenLabs voice id gives 409 and is not logged (AD-7).

const TTS_TIMEOUT_MS = 8000;

const Body = z.object({
  text: z.string().trim().min(1).max(1000),
  lang: z.enum(["hi-IN", "en-IN"]),
  role: z.enum(["app", "coach", "guest_male", "guest_female", "guest_en"]),
});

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
  if (!parsed.success) return error(400, "bad_request", "Invalid TTS request.");

  const tts = getTtsProvider();
  if (tts === null) return error(409, "key_not_set", "Premium TTS is not active.");

  const started = performance.now();
  try {
    const out = await withTimeout((signal) => tts.synthesize(parsed.data, signal), TTS_TIMEOUT_MS);
    return new Response(new Uint8Array(out.audio), { status: 200, headers: { "Content-Type": out.mime } });
  } catch (err) {
    if (err instanceof NoVoiceForRoleError) return error(409, "key_not_set", "No voice is set for this role.");
    logProviderFallback("tts", tts.name, fallbackReason(err), performance.now() - started, err);
    if (err instanceof TimeoutError) return error(504, "provider_timeout", "Text-to-speech timed out.");
    return error(502, "provider_failed", "Text-to-speech failed.");
  }
}
